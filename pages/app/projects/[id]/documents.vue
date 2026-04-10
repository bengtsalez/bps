<script setup lang="ts">
// Dokumentsida: ladda upp och lista projektdokument

const route = useRoute()
const projectId = route.params.id as string
const projectsStore = useProjectsStore()
const docsStore = useDocumentsStore()

const error = ref('')
const successMsg = ref('')

onMounted(async () => {
  await Promise.all([
    projectsStore.fetchProject(projectId),
    docsStore.listProjectDocuments(projectId),
  ])
})

async function handleUpload(file: File) {
  error.value = ''
  successMsg.value = ''
  try {
    await docsStore.uploadProjectDocument(projectId, file)
    successMsg.value = `${file.name} laddades upp.`
    await docsStore.listProjectDocuments(projectId)
  } catch (err) {
    error.value = String(err)
  }
}

async function openDocument(doc: any) {
  try {
    const url = await docsStore.getSignedUrl(doc)
    window.open(url, '_blank')
  } catch (err) {
    error.value = String(err)
  }
}
</script>

<template>
  <AppShell>
    <div class="page-content">
      <div class="text-muted mb-4" style="font-size:0.85rem">
        <NuxtLink to="/app/projects">Projekt</NuxtLink> /
        <NuxtLink :to="`/app/projects/${projectId}`">
          {{ projectsStore.currentProject?.project_label ?? '...' }}
        </NuxtLink> /
        Dokument
      </div>

      <h1>Dokument</h1>

      <div v-if="error" class="alert alert-error mb-4">{{ error }}</div>
      <div v-if="successMsg" class="alert alert-success mb-4">{{ successMsg }}</div>

      <!-- Uppladdning -->
      <UploadDropzone
        accept="application/pdf,image/*,.doc,.docx"
        :loading="docsStore.loading"
        @file-selected="handleUpload"
      />

      <!-- Dokumentlista -->
      <div class="card table-wrapper mt-4">
        <div v-if="docsStore.loading" class="text-muted" style="padding:1rem">Laddar...</div>
        <div v-else-if="docsStore.documents.length === 0" class="text-muted" style="padding:1rem">
          Inga dokument uppladdade ännu.
        </div>
        <table v-else>
          <thead>
            <tr>
              <th>Filnamn</th>
              <th>Typ</th>
              <th>Storlek</th>
              <th>Uppladdad</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="doc in docsStore.documents" :key="doc.id">
              <td>{{ doc.path.split('/').pop() }}</td>
              <td class="text-muted" style="font-size:0.8rem">{{ doc.mime }}</td>
              <td class="text-muted">{{ formatFileSize(doc.size) }}</td>
              <td class="text-muted">{{ formatDate(doc.created_at) }}</td>
              <td>
                <button class="btn btn-secondary" style="font-size:0.8rem" @click="openDocument(doc)">
                  Öppna
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </AppShell>
</template>

<script lang="ts">
import { formatDate, formatFileSize } from '~/utils/format'
</script>
