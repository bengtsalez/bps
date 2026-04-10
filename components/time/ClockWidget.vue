<script setup lang="ts">
// ClockWidget: visar aktuell stämplingstid och knappar för in/ut
import type { TimeEntry } from '~/types'
import { formatDateTime } from '~/utils/format'

const props = defineProps<{
  isClockedIn: boolean
  activeEntry: TimeEntry | null
}>()

const emit = defineEmits<{
  'clock-in': []
  'clock-out': []
}>()

// Räknare för hur länge man stämplat in
const elapsed = ref('00:00:00')
let timer: ReturnType<typeof setInterval> | null = null

function startTimer() {
  if (!props.activeEntry) return
  const startedAt = new Date(props.activeEntry.started_at).getTime()

  timer = setInterval(() => {
    const diff = Date.now() - startedAt
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    const s = Math.floor((diff % 60000) / 1000)
    elapsed.value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }, 1000)
}

function stopTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

watch(() => props.isClockedIn, (clocked) => {
  if (clocked) {
    startTimer()
  } else {
    stopTimer()
    elapsed.value = '00:00:00'
  }
}, { immediate: true })

onUnmounted(stopTimer)
</script>

<template>
  <div class="card" style="display:flex;align-items:center;gap:2rem;padding:1.5rem">
    <div>
      <div class="text-muted text-sm">Status</div>
      <div style="font-size:1.1rem;font-weight:600">
        <span v-if="isClockedIn" style="color:var(--color-success)">● Instämplad</span>
        <span v-else style="color:var(--color-text-muted)">○ Utstämplad</span>
      </div>
    </div>

    <div v-if="isClockedIn">
      <div class="text-muted text-sm">Instämplad sedan</div>
      <div class="font-mono" style="font-size:0.9rem">
        {{ activeEntry ? formatDateTime(activeEntry.started_at) : '' }}
      </div>
    </div>

    <div v-if="isClockedIn">
      <div class="text-muted text-sm">Förfluten tid</div>
      <div class="font-mono" style="font-size:1.5rem;font-weight:700;color:var(--color-primary)">
        {{ elapsed }}
      </div>
    </div>

    <div style="margin-left:auto">
      <button
        v-if="!isClockedIn"
        class="btn btn-success"
        @click="emit('clock-in')"
      >
        ▶ Stämpla in
      </button>
      <button
        v-else
        class="btn btn-danger"
        @click="emit('clock-out')"
      >
        ■ Stämpla ut
      </button>
    </div>
  </div>
</template>
