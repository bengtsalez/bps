<script setup lang="ts">
// Projektformulär – används vid skapande av nytt projekt

const props = defineProps<{
  name: string
  loading?: boolean
  error?: string
}>()

const emit = defineEmits<{
  'update:name': [value: string]
  'submit': []
}>()
</script>

<template>
  <form @submit.prevent="emit('submit')" novalidate>
    <h3>Skapa nytt projekt</h3>
    <p class="text-muted text-sm mb-4">
      Projektnummer och etikett (t.ex. ABC-2026-0001) genereras automatiskt.
    </p>

    <div v-if="error" class="alert alert-error mb-4">{{ error }}</div>

    <div class="form-group">
      <label for="project-name">Projektnamn *</label>
      <input
        id="project-name"
        :value="name"
        type="text"
        required
        minlength="2"
        placeholder="T.ex. Nybyggnad Villa Andersson"
        @input="emit('update:name', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <button type="submit" class="btn btn-primary" :disabled="loading">
      <span v-if="loading" class="spinner" style="width:14px;height:14px;border-width:2px" />
      {{ loading ? 'Skapar...' : 'Skapa projekt' }}
    </button>
  </form>
</template>
