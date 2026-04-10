<script setup lang="ts">
// Inloggningssida med e-post och lösenord via Supabase Auth
definePageMeta({ layout: 'auth' })

const authStore = useAuthStore()
const route = useRoute()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

// Visa felmeddelande om redirect hade ett felskäl
const redirectError = computed(() => {
  if (route.query.error === 'no_org') {
    return 'Ditt konto saknar organisation. Kontakta din administratör.'
  }
  return ''
})

async function handleLogin() {
  error.value = ''
  loading.value = true

  try {
    await authStore.signIn(email.value, password.value)
    await navigateTo('/app')
  } catch (err) {
    error.value = String(err)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrapper">
    <div class="login-card">
      <div class="login-logo">
        <h1>BPS</h1>
        <p class="text-muted">Projekthantering för byggföretag</p>
      </div>

      <div v-if="redirectError" class="alert alert-error">
        {{ redirectError }}
      </div>

      <form @submit.prevent="handleLogin" novalidate>
        <div class="form-group">
          <label for="email">E-postadress</label>
          <input
            id="email"
            v-model="email"
            type="email"
            autocomplete="email"
            required
            placeholder="din@epost.se"
          />
        </div>

        <div class="form-group">
          <label for="password">Lösenord</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            placeholder="••••••••"
          />
        </div>

        <div v-if="error" class="alert alert-error mt-2">
          {{ error }}
        </div>

        <button
          type="submit"
          class="btn btn-primary w-full mt-4"
          :disabled="loading"
        >
          <span v-if="loading" class="spinner" style="width:16px;height:16px;border-width:2px" />
          {{ loading ? 'Loggar in...' : 'Logga in' }}
        </button>
      </form>

      <p class="text-muted mt-4" style="font-size:0.8rem;text-align:center">
        Systemet skapar inte bokföring – endast projektdokumentation.
      </p>
    </div>
  </div>
</template>

<style scoped>
.login-wrapper {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-bg);
}

.login-card {
  width: 100%;
  max-width: 400px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: 2.5rem 2rem;
  box-shadow: var(--shadow-md);
}

.login-logo {
  text-align: center;
  margin-bottom: 2rem;
}

.login-logo h1 {
  font-size: 2.5rem;
  color: var(--color-primary);
  margin-bottom: 0.25rem;
}
</style>
