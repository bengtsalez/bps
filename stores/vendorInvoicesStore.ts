// Store: leverantörsfakturor
// Hanterar inkorg, OCR-utlösning och attestflöde.
// Ingen bokföring sker.

import { defineStore } from 'pinia'
import type { VendorInvoice, OcrExtraction, VendorInvoiceStatus } from '~/types'

export const useVendorInvoicesStore = defineStore('vendorInvoices', {
  state: () => ({
    inbox: [] as VendorInvoice[],
    currentInvoice: null as VendorInvoice | null,
    ocrLatest: null as OcrExtraction | null,
    loading: false,
    error: null as string | null,
  }),

  getters: {
    /** Fakturor som behöver granskning */
    needsReview: (state) =>
      state.inbox.filter((i) => i.status === 'needs_review'),
  },

  actions: {
    /** Ladda upp dokument och skapa leverantörsfaktura */
    async createVendorInvoiceFromUpload(file: File, projectId?: string) {
      this.loading = true
      this.error = null

      const orgStore = useOrgStore()
      const docsStore = useDocumentsStore()

      try {
        const result = await docsStore.uploadVendorInvoice(file, orgStore.orgId!, projectId)
        await this.fetchInbox()
        return result.vendorInvoiceId
      } catch (err) {
        this.error = String(err)
        throw err
      } finally {
        this.loading = false
      }
    },

    /** Hämta inkorg (alla eller filtrerade på status) */
    async fetchInbox(status?: VendorInvoiceStatus) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      let query = supabase
        .from('vendor_invoices')
        .select('*')
        .eq('org_id', orgStore.orgId!)
        .order('created_at', { ascending: false })

      if (status) {
        query = query.eq('status', status)
      }

      const { data, error } = await query

      if (error) {
        this.error = error.message
      } else {
        this.inbox = (data ?? []) as VendorInvoice[]
      }

      this.loading = false
    },

    /** Hämta enskild leverantörsfaktura med senaste OCR-extraktion */
    async fetchInvoice(id: string) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const [invResult, ocrResult] = await Promise.all([
        supabase
          .from('vendor_invoices')
          .select('*')
          .eq('id', id)
          .eq('org_id', orgStore.orgId!)
          .single(),
        supabase
          .from('ocr_extractions')
          .select('*, ocr_job:ocr_jobs!inner(*)')
          .eq('org_id', orgStore.orgId!)
          .eq('ocr_job.vendor_invoice_id', id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])

      if (invResult.error) {
        this.error = invResult.error.message
      } else {
        this.currentInvoice = invResult.data as VendorInvoice
      }

      this.ocrLatest = (ocrResult.data as OcrExtraction | null)
      this.loading = false
    },

    /** Utlös OCR-analys via Edge Function */
    async triggerOcr(vendorInvoiceId: string, documentId: string) {
      const orgStore = useOrgStore()
      const supabase = useSupabaseClient()

      // Hämta session för JWT
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Ej inloggad.')

      const response = await fetch(
        `${useRuntimeConfig().public.supabaseUrl}/functions/v1/ocr-dispatch`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            orgId: orgStore.orgId,
            vendorInvoiceId,
            documentId,
          }),
        }
      )

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error ?? 'OCR-anrop misslyckades.')
      }

      return response.json()
    },

    /** Attestera faktura (utan bokföring) */
    async approve(vendorInvoiceId: string, projectId?: string) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { error } = await supabase.rpc('approve_vendor_invoice', {
        p_org_id: orgStore.orgId!,
        p_vendor_invoice_id: vendorInvoiceId,
        p_project_id: projectId ?? null,
      })

      if (error) throw new Error(error.message)

      // Uppdatera lokal state
      const idx = this.inbox.findIndex((i) => i.id === vendorInvoiceId)
      if (idx >= 0) this.inbox[idx].status = 'approved'
      if (this.currentInvoice?.id === vendorInvoiceId) {
        this.currentInvoice.status = 'approved'
      }
    },

    /** Avvisa faktura */
    async reject(vendorInvoiceId: string, reason?: string) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { error } = await supabase.rpc('reject_vendor_invoice', {
        p_org_id: orgStore.orgId!,
        p_vendor_invoice_id: vendorInvoiceId,
        p_reason: reason ?? null,
      })

      if (error) throw new Error(error.message)

      const idx = this.inbox.findIndex((i) => i.id === vendorInvoiceId)
      if (idx >= 0) this.inbox[idx].status = 'rejected'
      if (this.currentInvoice?.id === vendorInvoiceId) {
        this.currentInvoice.status = 'rejected'
      }
    },
  },
})
