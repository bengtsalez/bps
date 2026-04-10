// Global middleware: autentisering
// Kräver inloggning för alla routes under /app.
// /login och / är publika.

export default defineNuxtRouteMiddleware((to) => {
  const user = useSupabaseUser()

  // Publika routes som inte kräver inloggning
  const publicRoutes = ['/', '/login', '/confirm']
  if (publicRoutes.includes(to.path)) {
    return
  }

  // Skydda alla routes under /app
  if (to.path.startsWith('/app')) {
    if (!user.value) {
      return navigateTo('/login')
    }
  }
})
