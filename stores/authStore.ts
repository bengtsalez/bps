// Store: autentisering
// Hanterar inloggning/utloggning via Supabase Auth.

import { defineStore } from 'pinia'
import type { User, Session } from '@supabase/supabase-js'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    session: null as Session | null,
    loading: false,
    error: null as string | null,
  }),

  getters: {
    isLoggedIn: (state) => !!state.user,
  },

  actions: {
    /** Ladda befintlig session (körs vid appstart) */
    async loadSession() {
      const supabase = useSupabaseClient()
      const { data } = await supabase.auth.getSession()
      this.session = data.session
      this.user = data.session?.user ?? null
    },

    /** Logga in med e-post och lösenord */
    async signIn(email: string, password: string) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        this.error = 'Inloggningen misslyckades. Kontrollera e-post och lösenord.'
        this.loading = false
        throw new Error(this.error)
      }

      this.user = data.user
      this.session = data.session
      this.loading = false
    },

    /** Logga ut */
    async signOut() {
      const supabase = useSupabaseClient()
      await supabase.auth.signOut()
      this.user = null
      this.session = null

      // Rensa andra stores
      const orgStore = useOrgStore()
      orgStore.$reset()

      await navigateTo('/login')
    },
  },
})
