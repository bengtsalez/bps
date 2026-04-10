<script setup lang="ts">
// Leverantörsfaktura-inkorg med statusfilter och uppladdning

const vendorStore = useVendorInvoicesStore()
const statusFilter = ref<string>('all')
const uploadError = ref('')
const uploadSuccess = ref('')

onMounted(() => vendorStore.fetchInbox())

const statusOptions = [
  { value: 'all', label: 'Alla' },
  { value: 'new', label: 'Nya' },
  { value: 'needs_review', label: 'Kräver granskning' },
  { value: 'approved', label: 'Attesterade' },
  { value: 'rejected', label: 'Avvisade' },
]

const filtered = computed(() => {
  if (statusFilter.value === 'all') return vendorStore.inbox
  return vendorStore.inbox.filter((i) => i.status === statusFilter.value)
})

async function handleUpload(file: File) {
  uploadError.value = ''
  uploadSuccess.value = ''
  try {
    const id = await vendorStore.createVendorInvoiceFromUpload(file)
    uploadSuccess.value = `Faktura skapad – OCR-analys startas.`
    // Utlös OCR automatiskt om dokumentet finns
    await vendorStore.fetchInbox()
  } catch (err) {
    uploadError.value = String(err)
  }
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <h1>Leverantörsfakturor</h1>
      <p class="text-muted mb-4">
        Ladda upp PDF/bild för OCR-inläsning och attestflöde. Ingen bokföring skapas.
      </p>

      <div v-if="uploadError" class="alert alert-error mb-4">{{ uploadError }}</div>
      <div v-if="uploadSuccess" class="alert alert-success mb-4">{{ uploadSuccess }}</div>

      <!-- Uppladdning -->
      <UploadDropzone
        accept="application/pdf,image/jpeg,image/png,image/tiff"
        :loading="vendorStore.loading"
        @file-selected="handleUpload"
      />

      <!-- Statusfilter -->
      <div class="flex gap-2 mt-4 mb-4">
        <button
          v-for="s in statusOptions"
          :key="s.value"
          class="btn btn-secondary"
          :style="statusFilter === s.value ? 'background:#dbeafe;border-color:#93c5fd;color:#1d4ed8' : ''"
          @click="statusFilter = s.value"
        >
          {{ s.label }}
        </button>
      </div>

      <!-- Fakturalista -->
      <div class="card table-wrapper">
        <div v-if="vendorStore.loading" class="text-muted" style="padding:1rem">Laddar fakturor...</div>
        <div v-else-if="filtered.length === 0" class="text-muted" style="padding:1.5rem;text-align:center">
          Inga fakturor i denna vy.
        </div>
        <table v-else>
          <thead>
            <tr>
              <th>Leverantör</th>
              <th>Fakturanr</th>
              <th>Belopp</th>
              <th>Förfall</th>
              <th>Status</th>
              <th>Inkommen</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="inv in filtered" :key="inv.id">
              <td>{{ inv.supplier_name ?? 'Okänd' }}</td>
              <td class="font-mono" style="font-size:0.85rem">{{ inv.invoice_no ?? '–' }}</td>
              <td>{{ inv.total_amount != null ? formatCurrency(inv.total_amount) : '–' }}</td>
              <td class="text-muted">{{ formatDate(inv.due_date) }}</td>
              <td><VendorInvoiceStatusBadge :status="inv.status" /></td>
              <td class="text-muted">{{ formatDate(inv.created_at) }}</td>
              <td>
                <NuxtLink :to="`/app/vendor-invoices/${inv.id}`" class="btn btn-secondary" style="font-size:0.8rem">
                  Granska
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </AppShell>
</template>

<script lang="ts">
import { formatDate, formatCurrency } from '~/utils/format'
</script>
