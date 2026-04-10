<script setup lang="ts">
// VendorInvoiceStatusBadge: visar status med rätt färg
import type { VendorInvoiceStatus } from '~/types'

const props = defineProps<{
  status: VendorInvoiceStatus
}>()

const statusConfig: Record<VendorInvoiceStatus, { label: string; cssClass: string }> = {
  new: { label: 'Ny', cssClass: 'badge-new' },
  needs_review: { label: 'Kräver granskning', cssClass: 'badge-review' },
  approved: { label: 'Attesterad', cssClass: 'badge-approved' },
  rejected: { label: 'Avvisad', cssClass: 'badge-rejected' },
}

const config = computed(() => statusConfig[props.status] ?? { label: props.status, cssClass: 'badge-draft' })
</script>

<template>
  <span :class="['badge', config.cssClass]">{{ config.label }}</span>
</template>
