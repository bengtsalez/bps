<script setup lang="ts">
// ManualTimeForm: formulär för manuell tidregistrering

const props = defineProps<{
  loading?: boolean
}>()

const emit = defineEmits<{
  'submit': [data: { date: string; minutes: number; note?: string }]
}>()

const today = new Date().toISOString().slice(0, 10)
const form = reactive({
  date: today,
  hours: 0,
  minutes: 0,
  note: '',
})

const totalMinutes = computed(() => form.hours * 60 + form.minutes)
const isValid = computed(() => totalMinutes.value > 0)

function handleSubmit() {
  if (!isValid.value) return
  emit('submit', {
    date: form.date,
    minutes: totalMinutes.value,
    note: form.note.trim() || undefined,
  })
}
</script>

<template>
  <div class="card mb-4">
    <h3>Manuell tidregistrering</h3>
    <form @submit.prevent="handleSubmit">
      <div class="grid-cols-2">
        <div class="form-group">
          <label>Datum *</label>
          <input v-model="form.date" type="date" required />
        </div>
        <div class="form-group">
          <label>Anteckning</label>
          <input v-model="form.note" type="text" placeholder="T.ex. Grävning fundament" />
        </div>
      </div>

      <div class="flex gap-4 items-center">
        <div class="form-group" style="margin:0">
          <label>Timmar</label>
          <input v-model.number="form.hours" type="number" min="0" max="24" style="width:80px" />
        </div>
        <div class="form-group" style="margin:0">
          <label>Minuter</label>
          <input v-model.number="form.minutes" type="number" min="0" max="59" style="width:80px" />
        </div>
        <div class="text-muted text-sm" style="align-self:flex-end;padding-bottom:1rem">
          = {{ totalMinutes }} min
        </div>
      </div>

      <button
        type="submit"
        class="btn btn-primary mt-2"
        :disabled="!isValid || loading"
      >
        {{ loading ? 'Sparar...' : 'Spara tid' }}
      </button>
    </form>
  </div>
</template>
