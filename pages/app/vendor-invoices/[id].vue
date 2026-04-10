<script setup lang="ts">
// Leverantörsfaktura-detalj: OCR-fält, PDF-visning, attest/avvisa

const route = useRoute()
const invoiceId = route.params.id as string
const vendorStore = useVendorInvoicesStore()
const docsStore = useDocumentsStore()
const orgStore = useOrgStore()

const pdfUrl = ref<string | null>(null)
const approveError = ref('')
const rejectReason = ref('')
const showRejectForm = ref(false)
const actionLoading = ref(false)

onMounted(async () => {
  await vendorStore.fetchInvoice(invoiceId)
  await loadPdf()
})

async function loadPdf() {
  const supabase = useSupabaseClient()
  // Hämta originaldokument kopplat till fakturan
  const { data } = await supabase
    .from('vendor_invoice_documents')
    .select('document:documents(*)')
    .eq('vendor_invoice_id', invoiceId)
    .eq('kind', 'original')
    .single()

  if (data?.document) {
    try {
      pdfUrl.value = await docsStore.getSignedUrl(data.document as any)
    } catch {
      pdfUrl.value = null
    }
  }
}

async function handleApprove() {
  approveError.value = ''
  actionLoading.value = true
  try {
    await vendorStore.approve(invoiceId)
    await navigateTo('/app/vendor-invoices')
  } catch (err) {
    approveError.value = String(err)
  } finally {
    actionLoading.value = false
  }
}

async function handleReject() {
  approveError.value = ''
  actionLoading.value = true
  try {
    await vendorStore.reject(invoiceId, rejectReason.value)
    await navigateTo('/app/vendor-invoices')
  } catch (err) {
    approveError.value = String(err)
  } finally {
    actionLoading.value = false
  }
}

const invoice = computed(() => vendorStore.currentInvoice)
const ocrData = computed(() => vendorStore.ocrLatest?.normalized)
const confidence = computed(() => vendorStore.ocrLatest?.confidence ?? {})

function lowConfidence(field: string): boolean {
  const val = confidence.value[field]
  return val != null && val < 0.7
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="text-muted mb-4" style="font-size:0.85rem">
        <NuxtLink to="/app/vendor-invoices">Leverantörsfakturor</NuxtLink> / Granska
      </div>

      <div v-if="vendorStore.loading" class="text-muted">Laddar...</div>
      <div v-else-if="!invoice" class="alert alert-error">Fakturan hittades inte.</div>

      <template v-else>
        <div class="flex justify-between items-center mb-4">
          <h1 style="margin:0">
            {{ invoice.supplier_name ?? 'Okänd leverantör' }}
          </h1>
          <VendorInvoiceStatusBadge :status="invoice.status" style="font-size:1rem" />
        </div>

        <div v-if="approveError" class="alert alert-error mb-4">{{ approveError }}</div>

        <div class="grid-cols-2" style="gap:1.5rem">
          <!-- OCR-formulär -->
          <div>
            <VendorInvoiceReviewForm
              :invoice="invoice"
              :ocr-data="ocrData"
              :confidence="confidence"
            />

            <!-- Attestknappar -->
            <div v-if="invoice.status === 'needs_review' || invoice.status === 'new'" class="mt-4 flex gap-2">
              <button
                class="btn btn-success"
                :disabled="actionLoading"
                @click="handleApprove"
              >
                ✓ Attestera
              </button>
              <button
                class="btn btn-danger"
                :disabled="actionLoading"
                @click="showRejectForm = !showRejectForm"
              >
                ✗ Avvisa
              </button>
            </div>

            <!-- Avvisaformulär -->
            <div v-if="showRejectForm" class="card mt-4">
              <div class="form-group">
                <label>Anledning till avvisning (valfritt)</label>
                <textarea v-model="rejectReason" placeholder="Beskriv varför fakturan avvisas..." />
              </div>
              <button
                class="btn btn-danger"
                :disabled="actionLoading"
                @click="handleReject"
              >
                Bekräfta avvisning
              </button>
            </div>
          </div>

          <!-- PDF-visning -->
          <div>
            <div class="card">
              <h3>Originaldokument</h3>
              <div v-if="!pdfUrl" class="text-muted">Inget dokument tillgängligt.</div>
              <div v-else>
                <a :href="pdfUrl" target="_blank" class="btn btn-secondary mb-2">
                  Öppna PDF i nytt fönster
                </a>
                <iframe
                  v-if="pdfUrl"
                  :src="pdfUrl"
                  style="width:100%;height:500px;border:1px solid var(--color-border);border-radius:var(--radius)"
                />
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppShell>
</template>
