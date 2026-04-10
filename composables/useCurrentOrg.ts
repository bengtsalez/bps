// Composable: aktiv organisation
// Ger snabb tillgång till orgId och orgStore utan att behöva importera store direkt.

export function useCurrentOrg() {
  const orgStore = useOrgStore()

  // Kräver att en aktiv org är vald
  const orgId = computed(() => {
    if (!orgStore.orgId) {
      throw new Error('Ingen aktiv organisation vald.')
    }
    return orgStore.orgId
  })

  return {
    orgId,
    orgStore,
    activeOrg: computed(() => orgStore.activeOrg),
    isAdmin: computed(() => orgStore.isAdmin),
    myRole: computed(() => orgStore.myRole),
  }
}
