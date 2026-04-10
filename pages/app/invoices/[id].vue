<script setup lang="ts">
// Fakturaeditor: lägg till rader, beräkna totaler, skicka

const route = useRoute()
const invoiceId = route.params.id as string
const store = useCustomerInvoicesStore()

const sendEmail = ref('')
const sendError = ref('')
const sendSuccess = ref('')
const sendLoading = ref(false)

onMounted(() => store.fetchInvoice(invoiceId))

const invoice = computed(() => store.currentInvoice)
const items = computed(() => store.items)
const canSend = computed(() => invoice.value?.status === 'draft' || invoice.value?.status === 'overdue')

async function handleSend() {
  if (!sendEmail.value) {
    sendError.value = 'Ange e-postadress.'
    return
  }
  sendError.value = ''
  sendLoading.value = true
  try {
    await store.sendInvoice(invoiceId, sendEmail.value)
    sendSuccess.value = `Fakturan skickades till ${sendEmail.value}.`
  } catch (err) {
    sendError.value = String(err)
  } finally {
    sendLoading.value = false
  }
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="text-muted mb-4" style="font-size:0.85rem">
        <NuxtLink to="/app/invoices">Kundfakturor</NuxtLink> /
        {{ invoice?.invoice_label ?? '...' }}
      </div>

      <div v-if="store.loading" class="text-muted">Laddar faktura...</div>
      <div v-else-if="!invoice" class="alert alert-error">Fakturan hittades inte.</div>

      <template v-else>
        <div class="flex justify-between items-center mb-4">
          <h1 style="margin:0">{{ invoice.invoice_label }}</h1>
          <span :class="`badge badge-${invoice.status}`" style="font-size:1rem;padding:0.4rem 1rem">
            {{ invoice.status }}
          </span>
        </div>

        <!-- Fakturaeditor -->
        <CustomerInvoiceEditor :invoice-id="invoiceId" />

        <!-- Skicka faktura -->
        <div v-if="canSend" class="card mt-4">
          <h3>Skicka faktura</h3>
          <p class="text-muted text-sm mb-4">
            En PDF genereras och skickas via e-post. Ingen bokföring skapas.
          </p>

          <div v-if="sendError" class="alert alert-error mb-2">{{ sendError }}</div>
          <div v-if="sendSuccess" class="alert alert-success mb-2">{{ sendSuccess }}</div>

          <div class="flex gap-2 items-center">
            <input
              v-model="sendEmail"
              type="email"
              placeholder="kund@epost.se"
              style="max-width:300px"
            />
            <button
              class="btn btn-primary"
              :disabled="sendLoading"
              @click="handleSend"
            >
              {{ sendLoading ? 'Skickar...' : 'Skicka faktura' }}
            </button>
          </div>
        </div>

        <div v-else-if="invoice.status === 'sent'" class="alert alert-success mt-4">
          Fakturan är skickad {{ invoice.sent_at ? formatDateTime(invoice.sent_at) : '' }}.
        </div>
      </template>
    </div>
  </AppShell>
</template>

<script lang="ts">
import { formatDateTime } from '~/utils/format'
</script>
