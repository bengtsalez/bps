<script setup lang="ts">
// Kundfakturalista

const customerInvoicesStore = useCustomerInvoicesStore()
const supabase = useSupabaseClient()
const orgStore = useOrgStore()

const customers = ref<any[]>([])
const showCreateForm = ref(false)
const createForm = reactive({ customerId: '', projectId: '' })
const createError = ref('')

onMounted(async () => {
  await customerInvoicesStore.fetchInvoices()
  const { data } = await supabase
    .from('customers')
    .select('id, name')
    .eq('org_id', orgStore.orgId!)
    .order('name')
  customers.value = data ?? []
})

async function createDraft() {
  if (!createForm.customerId) {
    createError.value = 'Välj en kund.'
    return
  }
  createError.value = ''
  try {
    const id = await customerInvoicesStore.createDraft(
      createForm.customerId,
      createForm.projectId || undefined
    )
    await navigateTo(`/app/invoices/${id}`)
  } catch (err) {
    createError.value = String(err)
  }
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="flex justify-between items-center mb-4">
        <h1 style="margin:0">Kundfakturor</h1>
        <button class="btn btn-primary" @click="showCreateForm = !showCreateForm">
          {{ showCreateForm ? 'Avbryt' : '+ Ny faktura' }}
        </button>
      </div>

      <p class="text-muted mb-4">
        Systemet skapar fakturadokument och status – ingen bokföring.
      </p>

      <!-- Skapa ny faktura -->
      <div v-if="showCreateForm" class="card mb-4" style="max-width:400px">
        <h3>Nytt fakturautkast</h3>
        <div v-if="createError" class="alert alert-error mb-2">{{ createError }}</div>
        <div class="form-group">
          <label>Kund *</label>
          <select v-model="createForm.customerId">
            <option value="">-- Välj kund --</option>
            <option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <button class="btn btn-primary" :disabled="customerInvoicesStore.loading" @click="createDraft">
          Skapa utkast
        </button>
      </div>

      <!-- Fakturalista -->
      <div class="card table-wrapper">
        <div v-if="customerInvoicesStore.loading" class="text-muted" style="padding:1rem">Laddar...</div>
        <div v-else-if="customerInvoicesStore.invoices.length === 0" class="text-muted" style="padding:1.5rem;text-align:center">
          Inga kundfakturor ännu.
        </div>
        <table v-else>
          <thead>
            <tr>
              <th>Fakturanr</th>
              <th>Status</th>
              <th>Belopp</th>
              <th>Förfall</th>
              <th>Skapat</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="inv in customerInvoicesStore.invoices" :key="inv.id">
              <td class="font-mono" style="font-size:0.85rem">{{ inv.invoice_label }}</td>
              <td>
                <span :class="`badge badge-${inv.status}`">{{ inv.status }}</span>
              </td>
              <td>{{ formatCurrency(inv.total_amount, inv.currency) }}</td>
              <td class="text-muted">{{ formatDate(inv.due_at) }}</td>
              <td class="text-muted">{{ formatDate(inv.created_at) }}</td>
              <td>
                <NuxtLink :to="`/app/invoices/${inv.id}`" class="btn btn-secondary" style="font-size:0.8rem">
                  Redigera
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
