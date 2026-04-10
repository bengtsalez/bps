<script setup lang="ts">
// InvoiceItemsTable: tabell med fakturarader
import type { CustomerInvoiceItem } from '~/types'
import { formatCurrency } from '~/utils/format'

const props = defineProps<{
  items: CustomerInvoiceItem[]
  canRemove?: boolean
}>()

const emit = defineEmits<{
  'remove': [id: string]
}>()
</script>

<template>
  <div class="table-wrapper">
    <div v-if="items.length === 0" class="text-muted text-sm" style="padding:1rem 0">
      Inga fakturarader. Lägg till rader nedan.
    </div>
    <table v-else>
      <thead>
        <tr>
          <th>Beskrivning</th>
          <th style="text-align:right">Antal</th>
          <th>Enhet</th>
          <th style="text-align:right">À-pris</th>
          <th style="text-align:right">Moms</th>
          <th style="text-align:right">Radbelopp</th>
          <th v-if="canRemove"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.id">
          <td>{{ item.description }}</td>
          <td style="text-align:right">{{ item.qty }}</td>
          <td class="text-muted">{{ item.unit }}</td>
          <td style="text-align:right">{{ formatCurrency(item.unit_price) }}</td>
          <td style="text-align:right" class="text-muted">{{ item.vat_rate }}%</td>
          <td style="text-align:right;font-weight:500">
            {{ formatCurrency(item.qty * item.unit_price) }}
          </td>
          <td v-if="canRemove">
            <button
              class="btn btn-danger"
              style="padding:0.2rem 0.5rem;font-size:0.8rem"
              @click="emit('remove', item.id)"
            >
              ✕
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
