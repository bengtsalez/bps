<script setup lang="ts">
// UploadDropzone: drag-and-drop + klick för filuppladdning

const props = defineProps<{
  accept?: string
  loading?: boolean
  label?: string
}>()

const emit = defineEmits<{
  'file-selected': [file: File]
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)

function handleFileChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) emit('file-selected', file)
  if (fileInput.value) fileInput.value.value = ''
}

function handleDrop(event: DragEvent) {
  isDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) emit('file-selected', file)
}

function handleDragOver(e: DragEvent) {
  e.preventDefault()
  isDragging.value = true
}

function handleDragLeave() {
  isDragging.value = false
}
</script>

<template>
  <div
    class="dropzone"
    :class="{ dragover: isDragging, 'disabled': loading }"
    @click="fileInput?.click()"
    @dragover.prevent="handleDragOver"
    @dragleave="handleDragLeave"
    @drop.prevent="handleDrop"
    style="cursor:pointer"
  >
    <input
      ref="fileInput"
      type="file"
      :accept="accept"
      style="display:none"
      @change="handleFileChange"
    />

    <div v-if="loading">
      <span class="spinner" />
      <p>Laddar upp...</p>
    </div>
    <div v-else>
      <div style="font-size:2rem;margin-bottom:0.5rem">📎</div>
      <p>{{ label ?? 'Dra och släpp fil här, eller klicka för att välja' }}</p>
      <p class="text-sm" style="margin-top:0.25rem;opacity:0.7">
        {{ accept ?? 'PDF, bilder, Word-dokument' }}
      </p>
    </div>
  </div>
</template>
