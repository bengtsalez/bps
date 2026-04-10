<script setup lang="ts">
// Inställningar: visa aktiv organisation, OCR-provider och e-postprovider

const orgStore = useOrgStore()
const authStore = useAuthStore()
const config = useRuntimeConfig()

const ocrProvider = ref(config.ocrProvider ?? 'none')
const emailProvider = ref(config.emailProvider ?? 'none')
</script>

<template>
  <AppShell>
    <div class="page-content">
      <h1>Inställningar</h1>

      <!-- Aktiv organisation -->
      <div class="card mb-4">
        <h2>Organisation</h2>
        <div class="form-group">
          <label>Aktiv organisation</label>
          <select
            :value="orgStore.orgId"
            @change="orgStore.setActiveOrg(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="org in orgStore.orgs" :key="org.id" :value="org.id">
              {{ org.name }} ({{ org.org_code }})
            </option>
          </select>
        </div>
        <div class="text-muted text-sm">
          Din roll: <strong>{{ orgStore.myRole ?? '–' }}</strong>
        </div>
      </div>

      <!-- OCR-provider (läge) -->
      <div class="card mb-4">
        <h2>OCR-provider (läge)</h2>
        <p class="text-muted text-sm mb-4">
          Konfigurera via miljövariabel <code>OCR_PROVIDER</code>.
          Nuvarande läge visas nedan (skrivskyddat i MVP).
        </p>
        <div class="form-group">
          <label>Aktiv OCR-provider</label>
          <input :value="ocrProvider" type="text" readonly style="background:var(--color-bg)" />
        </div>
        <p class="text-muted text-sm">
          Tillgängliga: <code>azure</code>, <code>aws</code>, <code>google</code>,
          <code>klippa</code>, <code>tesseract</code>, <code>selfhost</code>, <code>none</code>
        </p>
      </div>

      <!-- E-postprovider (läge) -->
      <div class="card mb-4">
        <h2>E-postprovider (läge)</h2>
        <p class="text-muted text-sm mb-4">
          Konfigurera via miljövariabel <code>EMAIL_PROVIDER</code>.
          Nuvarande läge visas nedan (skrivskyddat i MVP).
        </p>
        <div class="form-group">
          <label>Aktiv e-postprovider</label>
          <input :value="emailProvider" type="text" readonly style="background:var(--color-bg)" />
        </div>
        <p class="text-muted text-sm">
          Tillgängliga: <code>resend</code>, <code>sendgrid</code>, <code>smtp</code>, <code>none</code>
        </p>
      </div>

      <!-- Utloggning -->
      <div class="card">
        <h2>Konto</h2>
        <button class="btn btn-danger" @click="authStore.signOut()">
          Logga ut
        </button>
      </div>

      <p class="text-muted text-sm mt-4">
        BPS Projekthantering – MVP. Systemet innehåller ingen bokföring,
        ingen kontoplan och inga momsrapporter.
      </p>
    </div>
  </AppShell>
</template>
