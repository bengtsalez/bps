<script setup lang="ts">
// Projektöversikt: metadata, snabblänkar, statusändring

const route = useRoute()
const projectId = route.params.id as string
const projectsStore = useProjectsStore()
const orgStore = useOrgStore()

onMounted(() => projectsStore.fetchProject(projectId))

const project = computed(() => projectsStore.currentProject)
const loading = computed(() => projectsStore.loading)

const statusOptions = [
  { value: 'active', label: 'Aktiv' },
  { value: 'paused', label: 'Pausad' },
  { value: 'completed', label: 'Avslutad' },
  { value: 'archived', label: 'Arkiverad' },
]

async function changeStatus(status: string) {
  if (!project.value) return
  await projectsStore.updateProject(project.value.id, { status: status as any })
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div v-if="loading" class="text-muted">Laddar projekt...</div>
      <div v-else-if="!project" class="alert alert-error">Projektet hittades inte.</div>

      <template v-else>
        <!-- Rubrik -->
        <div class="flex justify-between items-center mb-4">
          <div>
            <div class="text-muted" style="font-size:0.85rem">
              <NuxtLink to="/app/projects">Projekt</NuxtLink> /
              <span class="font-mono">{{ project.project_label }}</span>
            </div>
            <h1 style="margin:0.25rem 0">{{ project.name }}</h1>
          </div>

          <div class="flex gap-2 items-center">
            <span :class="`badge badge-${project.status}`" style="font-size:0.9rem;padding:0.3rem 0.9rem">
              {{ project.status }}
            </span>
          </div>
        </div>

        <!-- Info-kort -->
        <div class="grid-cols-3 mb-4">
          <div class="card">
            <div class="text-muted text-sm">Projektnummer</div>
            <div class="font-mono" style="font-size:1.2rem;font-weight:600;color:var(--color-primary)">
              {{ project.project_label }}
            </div>
          </div>
          <div class="card">
            <div class="text-muted text-sm">Skapat</div>
            <div>{{ formatDate(project.created_at) }}</div>
          </div>
          <div class="card">
            <div class="text-muted text-sm">Status</div>
            <select
              :value="project.status"
              @change="changeStatus(($event.target as HTMLSelectElement).value)"
              style="width:auto;padding:0.25rem 0.5rem"
            >
              <option v-for="s in statusOptions" :key="s.value" :value="s.value">
                {{ s.label }}
              </option>
            </select>
          </div>
        </div>

        <!-- Snabblänkar till undersidor -->
        <div class="grid-cols-3">
          <NuxtLink :to="`/app/projects/${projectId}/time`" class="card" style="text-decoration:none;display:block">
            <div style="font-size:1.5rem;margin-bottom:0.5rem">⏱</div>
            <h3>Tid</h3>
            <p class="text-muted text-sm">Stämpla in/ut och se tidposter</p>
          </NuxtLink>

          <NuxtLink :to="`/app/projects/${projectId}/documents`" class="card" style="text-decoration:none;display:block">
            <div style="font-size:1.5rem;margin-bottom:0.5rem">📄</div>
            <h3>Dokument</h3>
            <p class="text-muted text-sm">Ladda upp och hantera filer</p>
          </NuxtLink>

          <div class="card">
            <div style="font-size:1.5rem;margin-bottom:0.5rem">🧾</div>
            <h3>Fakturor</h3>
            <p class="text-muted text-sm">
              <NuxtLink to="/app/vendor-invoices">Leverantörsfakturor</NuxtLink>
              &middot;
              <NuxtLink to="/app/invoices">Kundfakturor</NuxtLink>
            </p>
          </div>
        </div>
      </template>
    </div>
  </AppShell>
</template>

<script lang="ts">
import { formatDate } from '~/utils/format'
</script>
