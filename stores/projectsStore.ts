// Store: projekt
// Hanterar projektlista och CRUD via Supabase RPC.

import { defineStore } from 'pinia'
import { z } from 'zod'
import type { Project } from '~/types'

/** Valideringsschema för att skapa projekt */
const CreateProjectSchema = z.object({
  name: z.string().min(2, 'Projektnamnet är för kort (minst 2 tecken).'),
  customerId: z.string().uuid().optional(),
})

export const useProjectsStore = defineStore('projects', {
  state: () => ({
    projects: [] as Project[],
    currentProject: null as Project | null,
    loading: false,
    error: null as string | null,
  }),

  getters: {
    /** Hämta projekt efter ID */
    projectById: (state) => (id: string) =>
      state.projects.find((p) => p.id === id) ?? null,

    /** Antal aktiva projekt */
    activeCount: (state) =>
      state.projects.filter((p) => p.status === 'active').length,
  },

  actions: {
    /** Hämta alla projekt för aktiv organisation */
    async fetchProjects() {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()
      const orgId = orgStore.orgId

      if (!orgId) {
        this.error = 'Ingen aktiv organisation vald.'
        this.loading = false
        return
      }

      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })

      if (error) {
        this.error = error.message
      } else {
        this.projects = (data ?? []) as Project[]
      }

      this.loading = false
    },

    /** Hämta enstaka projekt */
    async fetchProject(id: string) {
      this.loading = true
      this.error = null

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()
      const orgId = orgStore.orgId

      if (!orgId) throw new Error('Ingen aktiv organisation vald.')

      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', id)
        .eq('org_id', orgId)
        .single()

      if (error) {
        this.error = error.message
      } else {
        this.currentProject = data as Project
      }

      this.loading = false
      return this.currentProject
    },

    /** Skapa nytt projekt via RPC (atomär etikett/löpnummer) */
    async createProject(name: string, customerId?: string) {
      // Validera input på klientsidan
      const parsed = CreateProjectSchema.parse({ name, customerId })

      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()
      const orgId = orgStore.orgId

      if (!orgId) throw new Error('Ingen aktiv organisation vald.')

      const { data, error } = await supabase.rpc('create_project', {
        p_org_id: orgId,
        p_name: parsed.name,
        p_customer_id: parsed.customerId ?? null,
      })

      if (error) throw new Error(error.message)

      // Uppdatera listan
      await this.fetchProjects()
      return data as Project
    },

    /** Uppdatera projektstatus */
    async updateProject(id: string, updates: Partial<Pick<Project, 'name' | 'status' | 'customer_id'>>) {
      const supabase = useSupabaseClient()
      const orgStore = useOrgStore()

      const { data, error } = await supabase
        .from('projects')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('org_id', orgStore.orgId!)
        .select()
        .single()

      if (error) throw new Error(error.message)

      // Uppdatera lokal state
      const idx = this.projects.findIndex((p) => p.id === id)
      if (idx >= 0) this.projects[idx] = data as Project
      if (this.currentProject?.id === id) this.currentProject = data as Project

      return data as Project
    },
  },
})
