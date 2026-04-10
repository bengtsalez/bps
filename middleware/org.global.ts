// Global middleware: organisations-val
// När användaren är inloggad och navigerar till /app väljs en aktiv organisation.
// MVP: väljer automatiskt första tillgängliga membership om inget är valt.

export default defineNuxtRouteMiddleware(async (to) => {
  // Kör endast för /app-routes
  if (!to.path.startsWith('/app')) return

  const user = useSupabaseUser()
  if (!user.value) return  // auth.global.ts hanterar redirect

  const orgStore = useOrgStore()

  // Ladda organisationer om de inte är laddade
  if (orgStore.orgs.length === 0) {
    await orgStore.loadMyOrgs()
  }

  // Välj aktiv org: MVP – välj första om ingen är vald
  if (!orgStore.orgId && orgStore.orgs.length > 0) {
    orgStore.setActiveOrg(orgStore.orgs[0].id)
  }

  // Ingen organisation hittades – skicka till en setup-sida (eller visa meddelande)
  if (!orgStore.orgId) {
    // MVP: redirect till login med meddelande om att ingen org hittades
    return navigateTo('/login?error=no_org')
  }
})
