<script setup lang="ts">
// Projektlista med statusfilter

const projectsStore = useProjectsStore()
const statusFilter = ref<string>('all')

onMounted(() => projectsStore.fetchProjects())

const filtered = computed(() => {
  if (statusFilter.value === 'all') return projectsStore.projects
  return projectsStore.projects.filter((p) => p.status === statusFilter.value)
})

const statuses = [
  { value: 'all', label: 'Alla' },
  { value: 'active', label: 'Aktiva' },
  { value: 'paused', label: 'Pausade' },
  { value: 'completed', label: 'Avslutade' },
  { value: 'archived', label: 'Arkiverade' },
]
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="flex justify-between items-center mb-4">
        <h1 style="margin:0">Projekt</h1>
        <NuxtLink to="/app/projects/new" class="btn btn-primary">
          + Nytt projekt
        </NuxtLink>
      </div>

      <!-- Statusfilter -->
      <div class="flex gap-2 mb-4">
        <button
          v-for="s in statuses"
          :key="s.value"
          class="btn btn-secondary"
          :style="statusFilter === s.value ? 'background:#dbeafe;border-color:#93c5fd;color:#1d4ed8' : ''"
          @click="statusFilter = s.value"
        >
          {{ s.label }}
        </button>
      </div>

      <div v-if="projectsStore.loading" class="text-muted">Laddar projekt...</div>
      <div v-else-if="filtered.length === 0" class="card text-muted" style="text-align:center;padding:3rem">
        Inga projekt hittades.
        <br>
        <NuxtLink to="/app/projects/new" class="btn btn-primary" style="margin-top:1rem">
          Skapa första projektet
        </NuxtLink>
      </div>
      <div v-else class="card table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Projektnummer</th>
              <th>Projektnamn</th>
              <th>Status</th>
              <th>Skapad</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filtered" :key="p.id">
              <td class="font-mono" style="font-size:0.85rem">{{ p.project_label }}</td>
              <td>{{ p.name }}</td>
              <td><span :class="`badge badge-${p.status}`">{{ p.status }}</span></td>
              <td class="text-muted">{{ formatDate(p.created_at) }}</td>
              <td>
                <NuxtLink :to="`/app/projects/${p.id}`" class="btn btn-secondary" style="font-size:0.8rem">
                  Öppna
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
import { formatDate } from '~/utils/format'
</script>
