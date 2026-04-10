<script setup lang="ts">
// Startsida: redirect baserat på inloggningsstatus
const user = useSupabaseUser()

// Om inloggad – gå till app, annars till login
if (user.value) {
  await navigateTo('/app')
} else {
  await navigateTo('/login')
}
</script>

<template>
  <div>
    <span class="spinner" />
  </div>
</template>
