// Store: dokument
// Hanterar uppladdning och listning av dokument i Supabase Storage.

import { defineStore } from 'pinia'
import type { Document } from '~/types'

export const useDocumentsStore = defineStore('documents', {
  state: () => ({
    documents: [] as Document[],
    loading: false,
    error: null as string | null,
  }),

  actions: {
    /** Ladda upp dokument till ett projekt */
    async uploadProjectDocument(projectId: string, file: File) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()
      const orgId = orgStore.orgId!

      // Sökvägskonvention: {org_id}/projects/{project_id}/{filnamn}
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
      const path = `${orgId}/projects/${projectId}/${Date.now()}_${safeName}`

      // Ladda upp till Storage
      const { error: uploadError } = await supabase.storage
        .from('project-documents')
        .upload(path, file, { upsert: false })

      if (uploadError) {
        this.error = `Uppladdning misslyckades: ${uploadError.message}`
        this.loading = false
        throw new Error(this.error)
      }

      // Registrera dokumentmetadata via RPC
      const { data: doc, error: regError } = await supabase.rpc('register_document', {
        p_org_id: orgId,
        p_bucket: 'project-documents',
        p_path: path,
        p_mime: file.type,
        p_size: file.size,
        p_sha256: null,
      })

      if (regError) {
        this.error = `Kunde inte registrera dokument: ${regError.message}`
        this.loading = false
        throw new Error(this.error)
      }

      // Koppla dokument till projekt
      await supabase.from('project_documents').insert({
        project_id: projectId,
        document_id: (doc as Document).id,
      })

      this.loading = false
      return doc as Document
    },

    /** Lista dokument för ett projekt */
    async listProjectDocuments(projectId: string) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { data, error } = await supabase
        .from('project_documents')
        .select('document:documents(*)')
        .eq('project_id', projectId)

      if (error) {
        this.error = error.message
        this.loading = false
        return []
      }

      this.documents = data
        .filter((d) => d.document)
        .map((d) => d.document as Document)

      this.loading = false
      return this.documents
    },

    /** Skapa signerad nedladdnings-URL för ett dokument */
    async getSignedUrl(document: Document, expiresIn = 3600): Promise<string> {
      const supabase = useSupabaseClient()

      const { data, error } = await supabase.storage
        .from(document.bucket)
        .createSignedUrl(document.path, expiresIn)

      if (error || !data?.signedUrl) {
        throw new Error('Kunde inte skapa nedladdningslänk.')
      }

      return data.signedUrl
    },

    /** Ladda upp leverantörsfaktura och skapa dokument + leverantörsfaktura via RPC */
    async uploadVendorInvoice(file: File, orgId: string, projectId?: string) {
      const supabase = useSupabaseClient()

      // Temporär sökväg (vendorInvoiceId är ännu okänt – skapas i DB)
      const tempId = crypto.randomUUID()
      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
      const path = `${orgId}/vendor-invoices/${tempId}/${safeName}`

      // Upload
      const { error: uploadError } = await supabase.storage
        .from('vendor-invoices')
        .upload(path, file, { upsert: false })

      if (uploadError) throw new Error(`Uppladdning misslyckades: ${uploadError.message}`)

      // Registrera dokument
      const { data: doc, error: docError } = await supabase.rpc('register_document', {
        p_org_id: orgId,
        p_bucket: 'vendor-invoices',
        p_path: path,
        p_mime: file.type,
        p_size: file.size,
        p_sha256: null,
      })

      if (docError) throw new Error(`Dokumentregistrering misslyckades: ${docError.message}`)

      // Skapa leverantörsfaktura
      const { data: vendorInvoiceId, error: viError } = await supabase.rpc(
        'create_vendor_invoice_from_document',
        {
          p_org_id: orgId,
          p_document_id: (doc as Document).id,
          p_project_id: projectId ?? null,
        }
      )

      if (viError) throw new Error(`Fakturaregistrering misslyckades: ${viError.message}`)

      return {
        document: doc as Document,
        vendorInvoiceId: vendorInvoiceId as string,
      }
    },
  },
})
