<script setup lang="ts">
// Kundlista och kundformulär

const supabase = useSupabaseClient()
const orgStore = useOrgStore()

const customers = ref<any[]>([])
const loading = ref(false)
const error = ref('')
const showForm = ref(false)

// Formulärfält
const form = reactive({
  name: '',
  orgno: '',
  email: '',
})

onMounted(() => fetchCustomers())

async function fetchCustomers() {
  loading.value = true
  const { data, error: err } = await supabase
    .from('customers')
    .select('*')
    .eq('org_id', orgStore.orgId!)
    .order('name')

  if (err) error.value = err.message
  else customers.value = data ?? []
  loading.value = false
}

async function createCustomer() {
  if (!form.name.trim()) {
    error.value = 'Kundnamn krävs.'
    return
  }

  error.value = ''
  loading.value = true

  const { error: err } = await supabase.from('customers').insert({
    org_id: orgStore.orgId!,
    name: form.name.trim(),
    orgno: form.orgno.trim() || null,
    email: form.email.trim() || null,
  })

  if (err) {
    error.value = err.message
  } else {
    form.name = ''
    form.orgno = ''
    form.email = ''
    showForm.value = false
    await fetchCustomers()
  }

  loading.value = false
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="flex justify-between items-center mb-4">
        <h1 style="margin:0">Kunder</h1>
        <button class="btn btn-primary" @click="showForm = !showForm">
          {{ showForm ? 'Avbryt' : '+ Ny kund' }}
        </button>
      </div>

      <div v-if="error" class="alert alert-error mb-4">{{ error }}</div>

      <!-- Kundformulär -->
      <div v-if="showForm" class="card mb-4" style="max-width:480px">
        <h3>Ny kund</h3>
        <form @submit.prevent="createCustomer">
          <div class="form-group">
            <label>Kundnamn *</label>
            <input v-model="form.name" type="text" required placeholder="AB Byggföretaget" />
          </div>
          <div class="form-group">
            <label>Organisationsnummer</label>
            <input v-model="form.orgno" type="text" placeholder="556000-0000" />
          </div>
          <div class="form-group">
            <label>E-postadress</label>
            <input v-model="form.email" type="email" placeholder="kontakt@kund.se" />
          </div>
          <button type="submit" class="btn btn-primary" :disabled="loading">
            Spara kund
          </button>
        </form>
      </div>

      <!-- Kundlista -->
      <div class="card table-wrapper">
        <div v-if="loading" class="text-muted" style="padding:1rem">Laddar kunder...</div>
        <div v-else-if="customers.length === 0" class="text-muted" style="padding:1.5rem;text-align:center">
          Inga kunder ännu. Skapa din första kund!
        </div>
        <table v-else>
          <thead>
            <tr>
              <th>Kundnamn</th>
              <th>Org.nr</th>
              <th>E-post</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in customers" :key="c.id">
              <td><strong>{{ c.name }}</strong></td>
              <td class="text-muted font-mono">{{ c.orgno ?? '–' }}</td>
              <td class="text-muted">{{ c.email ?? '–' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </AppShell>
</template>
