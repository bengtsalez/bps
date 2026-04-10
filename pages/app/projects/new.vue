<script setup lang="ts">
// Skapa nytt projekt via create_project RPC

const projectsStore = useProjectsStore()
const name = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  if (!name.value.trim()) {
    error.value = 'Projektnamn krävs.'
    return
  }

  error.value = ''
  loading.value = true

  try {
    const project = await projectsStore.createProject(name.value)
    await navigateTo(`/app/projects/${project.id}`)
  } catch (err) {
    error.value = String(err)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="flex items-center gap-2 mb-4">
        <NuxtLink to="/app/projects" class="text-muted">← Projekt</NuxtLink>
        <span class="text-muted">/</span>
        <h1 style="margin:0">Nytt projekt</h1>
      </div>

      <div class="card" style="max-width:480px">
        <ProjectForm
          v-model:name="name"
          :loading="loading"
          :error="error"
          @submit="submit"
        />
      </div>
    </div>
  </AppShell>
</template>
