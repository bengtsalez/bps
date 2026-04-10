// Store: kundfakturor
// Hanterar fakturaeditor, rader och utskick.
// Ingen bokföring sker.

import { defineStore } from 'pinia'
import type { CustomerInvoice, CustomerInvoiceItem } from '~/types'

export const useCustomerInvoicesStore = defineStore('customerInvoices', {
  state: () => ({
    invoices: [] as CustomerInvoice[],
    currentInvoice: null as CustomerInvoice | null,
    items: [] as CustomerInvoiceItem[],
    loading: false,
    error: null as string | null,
  }),

  getters: {
    /** Summa exklusive moms */
    totalExVat: (state) =>
      state.items.reduce((sum, i) => sum + i.qty * i.unit_price, 0),

    /** Beräknad moms */
    totalVat: (state) =>
      state.items.reduce((sum, i) => sum + (i.qty * i.unit_price * i.vat_rate) / 100, 0),

    /** Total inkl. moms */
    totalIncVat(): number {
      return this.totalExVat + this.totalVat
    },
  },

  actions: {
    /** Hämta alla kundfakturor */
    async fetchInvoices() {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { data, error } = await supabase
        .from('customer_invoices')
        .select('*')
        .eq('org_id', orgStore.orgId!)
        .order('created_at', { ascending: false })

      if (error) {
        this.error = error.message
      } else {
        this.invoices = (data ?? []) as CustomerInvoice[]
      }

      this.loading = false
    },

    /** Hämta enskild kundfaktura med rader */
    async fetchInvoice(id: string) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const [invResult, itemsResult] = await Promise.all([
        supabase
          .from('customer_invoices')
          .select('*')
          .eq('id', id)
          .eq('org_id', orgStore.orgId!)
          .single(),
        supabase
          .from('customer_invoice_items')
          .select('*')
          .eq('customer_invoice_id', id)
          .eq('org_id', orgStore.orgId!),
      ])

      if (invResult.error) {
        this.error = invResult.error.message
      } else {
        this.currentInvoice = invResult.data as CustomerInvoice
      }

      this.items = (itemsResult.data ?? []) as CustomerInvoiceItem[]
      this.loading = false
    },

    /** Skapa nytt fakturautkast via RPC */
    async createDraft(customerId: string, projectId?: string) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { data, error } = await supabase.rpc('create_customer_invoice_draft', {
        p_org_id: orgStore.orgId!,
        p_customer_id: customerId,
        p_project_id: projectId ?? null,
      })

      if (error) throw new Error(error.message)

      await this.fetchInvoices()
      return data as string
    },

    /** Lägg till fakturarad */
    async addItem(item: Omit<CustomerInvoiceItem, 'id' | 'org_id' | 'customer_invoice_id'>) {
      if (!this.currentInvoice) throw new Error('Ingen faktura vald.')

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { data, error } = await supabase
        .from('customer_invoice_items')
        .insert({
          ...item,
          org_id: orgStore.orgId!,
          customer_invoice_id: this.currentInvoice.id,
        })
        .select()
        .single()

      if (error) throw new Error(error.message)

      this.items.push(data as CustomerInvoiceItem)
      await this.recalcTotals()
    },

    /** Ta bort fakturarad */
    async removeItem(itemId: string) {
      const supabase = useSupabaseClient()

      const { error } = await supabase
        .from('customer_invoice_items')
        .delete()
        .eq('id', itemId)

      if (error) throw new Error(error.message)

      this.items = this.items.filter((i) => i.id !== itemId)
      await this.recalcTotals()
    },

    /** Räkna om totaler via RPC */
    async recalcTotals() {
      if (!this.currentInvoice) return

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { error } = await supabase.rpc('recalculate_customer_invoice_totals', {
        p_org_id: orgStore.orgId!,
        p_customer_invoice_id: this.currentInvoice.id,
      })

      if (error) throw new Error(error.message)

      // Uppdatera lokal state med beräknade värden
      if (this.currentInvoice) {
        this.currentInvoice.total_amount = this.totalIncVat
        this.currentInvoice.vat_amount = this.totalVat
      }
    },

    /** Skicka faktura via Edge Function (genererar PDF + e-post) */
    async sendInvoice(customerInvoiceId: string, toEmail: string) {
      const orgStore = useOrgStore()
      const supabase = useSupabaseClient()

      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Ej inloggad.')

      const response = await fetch(
        `${useRuntimeConfig().public.supabaseUrl}/functions/v1/invoice-send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            orgId: orgStore.orgId,
            customerInvoiceId,
            toEmail,
          }),
        }
      )

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error ?? 'Kunde inte skicka faktura.')
      }

      // Uppdatera lokal status
      if (this.currentInvoice?.id === customerInvoiceId) {
        this.currentInvoice.status = 'sent'
      }

      return response.json()
    },
  },
})
