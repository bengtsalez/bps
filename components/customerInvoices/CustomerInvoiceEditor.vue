<script setup lang="ts">
// CustomerInvoiceEditor: lägg till/ta bort fakturarader och visa totaler

const props = defineProps<{
  invoiceId: string
}>()

const store = useCustomerInvoicesStore()

// Formulär för ny fakturarad
const newItem = reactive({
  description: '',
  qty: 1,
  unit: 'st',
  unit_price: 0,
  vat_rate: 25,
  source_type: 'manual' as const,
})

const addError = ref('')

async function addItem() {
  if (!newItem.description.trim()) {
    addError.value = 'Beskrivning krävs.'
    return
  }
  if (newItem.unit_price <= 0) {
    addError.value = 'À-pris måste vara större än 0.'
    return
  }

  addError.value = ''

  try {
    await store.addItem({
      description: newItem.description,
      qty: newItem.qty,
      unit: newItem.unit,
      unit_price: newItem.unit_price,
      vat_rate: newItem.vat_rate,
      source_type: newItem.source_type,
      source_id: null,
    })
    // Återställ formulär
    newItem.description = ''
    newItem.qty = 1
    newItem.unit_price = 0
  } catch (err) {
    addError.value = String(err)
  }
}

async function removeItem(id: string) {
  try {
    await store.removeItem(id)
  } catch (err) {
    addError.value = String(err)
  }
}
</script>

<template>
  <div>
    <!-- Fakturarader -->
    <div class="card mb-4">
      <h3>Fakturarader</h3>

      <InvoiceItemsTable
        :items="store.items"
        :can-remove="true"
        @remove="removeItem"
      />

      <!-- Lägg till rad -->
      <div class="mt-4">
        <h4 style="font-size:0.9rem;margin-bottom:0.75rem">Lägg till rad</h4>
        <div v-if="addError" class="alert alert-error mb-2">{{ addError }}</div>

        <div class="grid-cols-2">
          <div class="form-group">
            <label>Beskrivning *</label>
            <input v-model="newItem.description" type="text" placeholder="T.ex. Arbetstid vecka 15" />
          </div>
          <div class="form-group">
            <label>Enhet</label>
            <select v-model="newItem.unit">
              <option value="st">st</option>
              <option value="h">h</option>
              <option value="m">m</option>
              <option value="m²">m²</option>
              <option value="m³">m³</option>
              <option value="kg">kg</option>
            </select>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:80px 120px 100px 100px;gap:1rem">
          <div class="form-group">
            <label>Antal</label>
            <input v-model.number="newItem.qty" type="number" min="0.01" step="0.01" />
          </div>
          <div class="form-group">
            <label>À-pris (kr)</label>
            <input v-model.number="newItem.unit_price" type="number" min="0" step="0.01" />
          </div>
          <div class="form-group">
            <label>Moms %</label>
            <select v-model.number="newItem.vat_rate">
              <option :value="0">0%</option>
              <option :value="6">6%</option>
              <option :value="12">12%</option>
              <option :value="25">25%</option>
            </select>
          </div>
          <div class="form-group" style="align-self:flex-end">
            <button class="btn btn-primary" @click="addItem">+ Lägg till</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Totaler -->
    <div class="card">
      <table>
        <tbody>
          <tr>
            <td>Netto (exkl. moms)</td>
            <td style="text-align:right;font-weight:500">
              {{ formatCurrency(store.totalExVat) }}
            </td>
          </tr>
          <tr>
            <td>Moms</td>
            <td style="text-align:right">{{ formatCurrency(store.totalVat) }}</td>
          </tr>
          <tr style="font-size:1.1rem;font-weight:700;color:var(--color-primary)">
            <td>ATT BETALA</td>
            <td style="text-align:right">{{ formatCurrency(store.totalIncVat) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script lang="ts">
import { formatCurrency } from '~/utils/format'
</script>
