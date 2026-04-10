// Store: organisation
// Hanterar vilken organisation som är aktiv (multi-tenant).

import { defineStore } from 'pinia'
import type { Organization, Membership } from '~/types'

export const useOrgStore = defineStore('org', {
  state: () => ({
    orgId: null as string | null,
    orgs: [] as Organization[],
    memberships: [] as Membership[],
    loading: false,
    error: null as string | null,
  }),

  getters: {
    /** Aktiv organisations-objekt */
    activeOrg: (state): Organization | null =>
      state.orgs.find((o) => o.id === state.orgId) ?? null,

    /** Roll i aktiv organisation */
    myRole: (state): Membership['role'] | null => {
      const supabaseUser = useSupabaseUser()
      const uid = supabaseUser.value?.id
      if (!uid || !state.orgId) return null
      return state.memberships.find(
        (m) => m.org_id === state.orgId && m.user_id === uid
      )?.role ?? null
    },

    isAdmin(): boolean {
      return this.myRole === 'owner' || this.myRole === 'admin'
    },
  },

  actions: {
    /** Ladda alla organisationer som den inloggade användaren är med i */
    async loadMyOrgs() {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const supabaseUser = useSupabaseUser()
      const uid = supabaseUser.value?.id

      if (!uid) {
        this.loading = false
        return
      }

      // Hämta membership + organisations-data
      const { data, error } = await supabase
        .from('memberships')
        .select('*, organization:organizations(*)')
        .eq('user_id', uid)

      if (error) {
        this.error = 'Kunde inte ladda organisationer.'
        this.loading = false
        return
      }

      // Särskilj memberships och orgs
      this.memberships = data.map((m) => ({
        id: m.id,
        org_id: m.org_id,
        user_id: m.user_id,
        role: m.role,
        created_at: m.created_at,
      }))

      this.orgs = data
        .filter((m) => m.organization)
        .map((m) => m.organization as Organization)

      // MVP: välj första org automatiskt om ingen är vald
      if (!this.orgId && this.orgs.length > 0) {
        this.orgId = this.orgs[0].id
      }

      this.loading = false
    },

    /** Sätt aktiv organisation */
    setActiveOrg(orgId: string) {
      this.orgId = orgId
    },
  },

  persist: {
    // Spara aktiv org i localStorage
    paths: ['orgId'],
  },
})
