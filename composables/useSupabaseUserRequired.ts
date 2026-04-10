// Composable: kräver inloggad användare
// Kastar/redirectar om användaren inte är inloggad.
// Används i pages som aldrig ska nås av oinloggade.

export function useSupabaseUserRequired() {
  const user = useSupabaseUser()

  if (!user.value) {
    // Middleware hanterar redirect, men som extra säkerhet:
    throw createError({
      statusCode: 401,
      message: 'Du måste vara inloggad för att se denna sida.',
    })
  }

  return user
}
