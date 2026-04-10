<script setup lang="ts">
// VendorInvoiceReviewForm: visa OCR-extraherade fält med konfidensindikator

import type { VendorInvoice, NormalizedOcrResult } from '~/types'

const props = defineProps<{
  invoice: VendorInvoice
  ocrData?: NormalizedOcrResult
  confidence?: Record<string, number>
}>()

/** Visa "Låg konfidens"-badge om konfidens < 0.7 */
function isLowConfidence(field: string): boolean {
  const val = props.confidence?.[field]
  return val != null && val < 0.7
}

/** Konfidensprocent formaterat */
function confidencePercent(field: string): string {
  const val = props.confidence?.[field]
  if (val == null) return ''
  return `${Math.round(val * 100)}%`
}

// Redigerbara fält (MVP: visning + lokal redigering, sparas ej automatiskt)
const form = reactive({
  supplier_name: props.invoice.supplier_name ?? props.ocrData?.supplier_name ?? '',
  invoice_no: props.invoice.invoice_no ?? props.ocrData?.invoice_no ?? '',
  invoice_date: props.invoice.invoice_date ?? props.ocrData?.invoice_date ?? '',
  due_date: props.invoice.due_date ?? props.ocrData?.due_date ?? '',
  total_amount: props.invoice.total_amount ?? props.ocrData?.total_amount ?? '',
  vat_amount: props.invoice.vat_amount ?? props.ocrData?.vat_amount ?? '',
  bankgiro: props.invoice.bankgiro ?? props.ocrData?.bankgiro ?? '',
  ocr_reference: props.invoice.ocr_reference ?? props.ocrData?.ocr_reference ?? '',
})

// Synka om invoice ändras
watch(() => props.invoice, (inv) => {
  form.supplier_name = inv.supplier_name ?? props.ocrData?.supplier_name ?? ''
  form.invoice_no = inv.invoice_no ?? props.ocrData?.invoice_no ?? ''
})
</script>

<template>
  <div class="card">
    <div class="flex justify-between items-center mb-4">
      <h3 style="margin:0">OCR-extraherade fält</h3>
      <div v-if="ocrData" class="badge badge-review">OCR-granskning</div>
      <div v-else class="badge badge-draft">Ingen OCR</div>
    </div>

    <!-- Fält med konfidensindikator -->
    <div class="form-group">
      <label>
        Leverantör
        <span v-if="isLowConfidence('supplier_name')" class="badge badge-review" style="margin-left:0.5rem;font-size:0.7rem">
          Låg konfidens {{ confidencePercent('supplier_name') }}
        </span>
      </label>
      <input v-model="form.supplier_name" type="text" />
    </div>

    <div class="grid-cols-2">
      <div class="form-group">
        <label>
          Fakturanummer
          <span v-if="isLowConfidence('invoice_no')" class="badge badge-review" style="margin-left:0.5rem;font-size:0.7rem">
            Låg konfidens
          </span>
        </label>
        <input v-model="form.invoice_no" type="text" class="font-mono" />
      </div>

      <div class="form-group">
        <label>
          Fakturadatum
          <span v-if="isLowConfidence('invoice_date')" class="badge badge-review" style="margin-left:0.5rem;font-size:0.7rem">
            Låg konfidens
          </span>
        </label>
        <input v-model="form.invoice_date" type="date" />
      </div>
    </div>

    <div class="grid-cols-2">
      <div class="form-group">
        <label>Förfallodatum</label>
        <input v-model="form.due_date" type="date" />
      </div>

      <div class="form-group">
        <label>
          Totalbelopp (kr)
          <span v-if="isLowConfidence('total_amount')" class="badge badge-review" style="margin-left:0.5rem;font-size:0.7rem">
            Låg konfidens
          </span>
        </label>
        <input v-model="form.total_amount" type="number" step="0.01" />
      </div>
    </div>

    <div class="grid-cols-2">
      <div class="form-group">
        <label>Momsbelopp (kr)</label>
        <input v-model="form.vat_amount" type="number" step="0.01" />
      </div>

      <div class="form-group">
        <label>Bankgiro</label>
        <input v-model="form.bankgiro" type="text" class="font-mono" />
      </div>
    </div>

    <div class="form-group">
      <label>
        OCR-referens (betalningsreferens)
        <span v-if="isLowConfidence('ocr_reference')" class="badge badge-review" style="margin-left:0.5rem;font-size:0.7rem">
          Låg konfidens
        </span>
      </label>
      <input v-model="form.ocr_reference" type="text" class="font-mono" />
    </div>

    <p class="text-muted text-sm">
      Fält extraherade av OCR. Verifiera mot originaldokumentet.
      Ingen bokföring skapas vid attest.
    </p>
  </div>
</template>
