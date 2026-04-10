// Store: tidposter
// Hanterar stämpling in/ut och manuella tidposter.

import { defineStore } from 'pinia'
import type { TimeEntry } from '~/types'

export const useTimeStore = defineStore('time', {
  state: () => ({
    timeEntries: [] as TimeEntry[],
    activeClockEntry: null as TimeEntry | null,  // Pågående stämpling
    loading: false,
    error: null as string | null,
  }),

  getters: {
    /** Totalt antal minuter för aktuell lista */
    totalMinutes: (state) =>
      state.timeEntries.reduce((sum, e) => sum + e.minutes, 0),

    /** Är användaren instämplad? */
    isClockedIn: (state) => !!state.activeClockEntry,
  },

  actions: {
    /** Hämta tidposter för ett projekt */
    async fetchProjectTime(projectId: string) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()
      const user = useSupabaseUser()

      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('project_id', projectId)
        .eq('org_id', orgStore.orgId!)
        .order('started_at', { ascending: false })

      if (error) {
        this.error = error.message
      } else {
        this.timeEntries = (data ?? []) as TimeEntry[]
      }

      // Kontrollera om användaren har en aktiv stämpling
      if (user.value) {
        this.activeClockEntry = this.timeEntries.find(
          (e) => e.type === 'clock' && e.ended_at === null && e.user_id === user.value!.id
        ) ?? null
      }

      this.loading = false
    },

    /** Kontrollera aktiv stämpling (körs vid appstart) */
    async checkActiveClockEntry() {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()
      const user = useSupabaseUser()

      if (!orgStore.orgId || !user.value) return

      const { data } = await supabase
        .from('time_entries')
        .select('*')
        .eq('org_id', orgStore.orgId)
        .eq('user_id', user.value.id)
        .eq('type', 'clock')
        .is('ended_at', null)
        .single()

      this.activeClockEntry = (data as TimeEntry | null) ?? null
    },

    /** Stämpla in på projekt */
    async clockIn(projectId: string, note?: string) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { data, error } = await supabase.rpc('clock_in', {
        p_org_id: orgStore.orgId!,
        p_project_id: projectId,
        p_note: note ?? null,
      })

      if (error) throw new Error(error.message)

      // Uppdatera aktiv stämpling
      await this.checkActiveClockEntry()
      return data as string
    },

    /** Stämpla ut */
    async clockOut(entryId: string, note?: string) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { error } = await supabase.rpc('clock_out', {
        p_org_id: orgStore.orgId!,
        p_time_entry_id: entryId,
        p_note: note ?? null,
      })

      if (error) throw new Error(error.message)

      this.activeClockEntry = null
    },

    /** Skapa manuell tidpost */
    async createManual(projectId: string, date: string, minutes: number, note?: string) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      if (minutes <= 0) throw new Error('Antal minuter måste vara större än 0.')

      const { data, error } = await supabase.rpc('create_manual_time_entry', {
        p_org_id: orgStore.orgId!,
        p_project_id: projectId,
        p_date: date,
        p_minutes: minutes,
        p_note: note ?? null,
      })

      if (error) throw new Error(error.message)

      return data as string
    },
  },
})
