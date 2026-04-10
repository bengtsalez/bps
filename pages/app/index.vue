<script setup lang="ts">
// Dashboard: senaste projekt + inkorg för leverantörsfakturor som behöver granskning

const projectsStore = useProjectsStore()
const vendorStore = useVendorInvoicesStore()
const timeStore = useTimeStore()

onMounted(async () => {
  await Promise.all([
    projectsStore.fetchProjects(),
    vendorStore.fetchInbox(),
    timeStore.checkActiveClockEntry(),
  ])
})

const recentProjects = computed(() => projectsStore.projects.slice(0, 5))
const needsReview = computed(() => vendorStore.needsReview)
</script>

<template>
  <AppShell>
    <div class="page-content">
      <h1>Dashboard</h1>

      <!-- Aktiv stämpling -->
      <div v-if="timeStore.isClockedIn" class="alert alert-info">
        <strong>Du är instämplad</strong> – kom ihåg att stämpla ut.
        <NuxtLink
          v-if="timeStore.activeClockEntry"
          :to="`/app/projects/${timeStore.activeClockEntry.project_id}/time`"
          class="btn btn-secondary"
          style="margin-left:1rem;padding:0.25rem 0.75rem"
        >
          Gå till tid
        </NuxtLink>
      </div>

      <div class="grid-cols-2" style="margin-top:1.5rem">
        <!-- Senaste projekt -->
        <div class="card">
          <div class="flex justify-between items-center mb-4">
            <h2 style="margin:0">Senaste projekt</h2>
            <NuxtLink to="/app/projects" class="btn btn-secondary" style="font-size:0.8rem">
              Visa alla
            </NuxtLink>
          </div>

          <div v-if="projectsStore.loading" class="text-muted">Laddar...</div>
          <div v-else-if="recentProjects.length === 0" class="text-muted">
            Inga projekt ännu.
            <NuxtLink to="/app/projects/new">Skapa ett projekt</NuxtLink>
          </div>
          <table v-else>
            <tbody>
              <tr v-for="p in recentProjects" :key="p.id">
                <td>
                  <NuxtLink :to="`/app/projects/${p.id}`" class="font-mono" style="font-size:0.85rem">
                    {{ p.project_label }}
                  </NuxtLink>
                </td>
                <td>{{ p.name }}</td>
                <td>
                  <span :class="`badge badge-${p.status}`">
                    {{ p.status }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Inkorg leverantörsfakturor -->
        <div class="card">
          <div class="flex justify-between items-center mb-4">
            <h2 style="margin:0">
              Fakturor att granska
              <span v-if="needsReview.length > 0" class="badge badge-review" style="margin-left:0.5rem">
                {{ needsReview.length }}
              </span>
            </h2>
            <NuxtLink to="/app/vendor-invoices" class="btn btn-secondary" style="font-size:0.8rem">
              Visa alla
            </NuxtLink>
          </div>

          <div v-if="vendorStore.loading" class="text-muted">Laddar...</div>
          <div v-else-if="needsReview.length === 0" class="text-muted">
            Inga fakturor att granska just nu.
          </div>
          <table v-else>
            <tbody>
              <tr v-for="inv in needsReview" :key="inv.id">
                <td>
                  <NuxtLink :to="`/app/vendor-invoices/${inv.id}`">
                    {{ inv.supplier_name ?? 'Okänd leverantör' }}
                  </NuxtLink>
                </td>
                <td>{{ inv.invoice_no ?? '–' }}</td>
                <td>{{ inv.total_amount != null ? inv.total_amount.toFixed(2) + ' kr' : '–' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </AppShell>
</template>
