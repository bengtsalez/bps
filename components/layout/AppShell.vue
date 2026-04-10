<script setup lang="ts">
// AppShell: sidebar-navigation + topbar
// Används som wrapper-komponent på alla /app-sidor.

const route = useRoute()
const authStore = useAuthStore()
const orgStore = useOrgStore()

const navItems = [
  { to: '/app', label: 'Dashboard', icon: '🏠' },
  { to: '/app/projects', label: 'Projekt', icon: '🏗️' },
  { to: '/app/vendor-invoices', label: 'Leverantörsfakturor', icon: '📥' },
  { to: '/app/customers', label: 'Kunder', icon: '👥' },
  { to: '/app/invoices', label: 'Kundfakturor', icon: '🧾' },
  { to: '/app/settings', label: 'Inställningar', icon: '⚙️' },
]

const user = useSupabaseUser()
</script>

<template>
  <div class="app-shell">
    <!-- Sidebar -->
    <aside class="sidebar">
      <div class="sidebar-logo">
        <div style="font-size:1.8rem;font-weight:800;color:var(--color-primary)">BPS</div>
        <div style="font-size:0.75rem;color:var(--color-text-muted)">
          {{ orgStore.activeOrg?.name ?? 'Projekthantering' }}
        </div>
      </div>

      <nav class="sidebar-nav">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :class="{ 'router-link-active': route.path === item.to || (item.to !== '/app' && route.path.startsWith(item.to)) }"
        >
          <span>{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <!-- Organisationsväljare -->
      <div v-if="orgStore.orgs.length > 1" style="margin-top:auto;padding-top:1rem;border-top:1px solid var(--color-border)">
        <div style="font-size:0.75rem;color:var(--color-text-muted);margin-bottom:0.25rem">Organisation</div>
        <select
          :value="orgStore.orgId"
          style="font-size:0.8rem;padding:0.25rem"
          @change="orgStore.setActiveOrg(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="org in orgStore.orgs" :key="org.id" :value="org.id">
            {{ org.name }}
          </option>
        </select>
      </div>
    </aside>

    <!-- Huvudinnehåll -->
    <div class="main-content">
      <!-- Topbar -->
      <header class="topbar">
        <div style="font-size:0.85rem;color:var(--color-text-muted)">
          {{ orgStore.activeOrg?.org_code ?? '' }}
        </div>
        <div class="flex items-center gap-4">
          <span class="text-muted text-sm">{{ user?.email }}</span>
          <button class="btn btn-secondary" style="font-size:0.8rem" @click="authStore.signOut()">
            Logga ut
          </button>
        </div>
      </header>

      <!-- Page-innehåll (slot) -->
      <slot />
    </div>
  </div>
</template>
