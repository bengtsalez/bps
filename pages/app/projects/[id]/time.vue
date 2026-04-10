<script setup lang="ts">
// Tidssida: stämpla in/ut + manuella tidposter

const route = useRoute()
const projectId = route.params.id as string
const projectsStore = useProjectsStore()
const timeStore = useTimeStore()

const showManualForm = ref(false)
const error = ref('')

onMounted(async () => {
  await Promise.all([
    projectsStore.fetchProject(projectId),
    timeStore.fetchProjectTime(projectId),
  ])
})

async function handleClockIn() {
  error.value = ''
  try {
    await timeStore.clockIn(projectId)
    await timeStore.fetchProjectTime(projectId)
  } catch (err) {
    error.value = String(err)
  }
}

async function handleClockOut() {
  error.value = ''
  if (!timeStore.activeClockEntry) return
  try {
    await timeStore.clockOut(timeStore.activeClockEntry.id)
    await timeStore.fetchProjectTime(projectId)
  } catch (err) {
    error.value = String(err)
  }
}

async function handleManualSubmit(data: { date: string; minutes: number; note?: string }) {
  error.value = ''
  try {
    await timeStore.createManual(projectId, data.date, data.minutes, data.note)
    showManualForm.value = false
    await timeStore.fetchProjectTime(projectId)
  } catch (err) {
    error.value = String(err)
  }
}

const totalFormatted = computed(() => formatMinutes(timeStore.totalMinutes))
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="text-muted mb-4" style="font-size:0.85rem">
        <NuxtLink to="/app/projects">Projekt</NuxtLink> /
        <NuxtLink :to="`/app/projects/${projectId}`">
          {{ projectsStore.currentProject?.project_label ?? '...' }}
        </NuxtLink> /
        Tid
      </div>

      <div class="flex justify-between items-center mb-4">
        <h1 style="margin:0">Tidrapport</h1>
        <div class="text-muted">Totalt: <strong>{{ totalFormatted }}</strong></div>
      </div>

      <div v-if="error" class="alert alert-error mb-4">{{ error }}</div>

      <!-- Stämpelklocka -->
      <ClockWidget
        :is-clocked-in="timeStore.isClockedIn"
        :active-entry="timeStore.activeClockEntry"
        @clock-in="handleClockIn"
        @clock-out="handleClockOut"
      />

      <!-- Manuell tid -->
      <div class="mt-4 mb-4">
        <button
          class="btn btn-secondary"
          @click="showManualForm = !showManualForm"
        >
          {{ showManualForm ? 'Avbryt' : '+ Lägg till manuell tid' }}
        </button>
      </div>

      <ManualTimeForm
        v-if="showManualForm"
        :loading="timeStore.loading"
        @submit="handleManualSubmit"
      />

      <!-- Tidpostlista -->
      <div class="card table-wrapper mt-4">
        <div v-if="timeStore.loading" class="text-muted" style="padding:1rem">Laddar tidposter...</div>
        <div v-else-if="timeStore.timeEntries.length === 0" class="text-muted" style="padding:1rem">
          Inga tidposter för detta projekt.
        </div>
        <table v-else>
          <thead>
            <tr>
              <th>Datum</th>
              <th>Typ</th>
              <th>Starttid</th>
              <th>Sluttid</th>
              <th>Tid</th>
              <th>Anteckning</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in timeStore.timeEntries" :key="entry.id">
              <td>{{ formatDate(entry.started_at) }}</td>
              <td>
                <span :class="entry.type === 'clock' ? 'badge badge-active' : 'badge badge-draft'">
                  {{ entry.type === 'clock' ? 'Stämpel' : 'Manuell' }}
                </span>
              </td>
              <td class="font-mono" style="font-size:0.85rem">{{ formatDateTime(entry.started_at) }}</td>
              <td class="font-mono" style="font-size:0.85rem">
                <span v-if="entry.ended_at">{{ formatDateTime(entry.ended_at) }}</span>
                <span v-else class="badge badge-review">Pågående</span>
              </td>
              <td><strong>{{ formatMinutes(entry.minutes) }}</strong></td>
              <td class="text-muted">{{ entry.note ?? '–' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </AppShell>
</template>

<script lang="ts">
import { formatDate, formatDateTime, formatMinutes } from '~/utils/format'
</script>
