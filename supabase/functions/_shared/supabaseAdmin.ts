// Admin-klient för Supabase (använder service role-nyckel)
// VIKTIGT: Används ENDAST i Edge Functions (server-side), aldrig i klienten.

import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

let adminClient: SupabaseClient | null = null

/**
 * Returnerar en Supabase-klient med service role-nyckel (full access, kringgår RLS).
 * Används av Edge Functions för att utföra privilegierade operationer.
 */
export function getAdminClient(): SupabaseClient {
  if (adminClient) return adminClient

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Saknade miljövariabler: SUPABASE_URL och/eller SUPABASE_SERVICE_ROLE_KEY')
  }

  adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  return adminClient
}

/**
 * Skapar en Supabase-klient med användarens JWT-token (respekterar RLS).
 * Används när vi vill köra som den inloggade användaren.
 */
export function getUserClient(authToken: string): SupabaseClient {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')

  if (!supabaseUrl || !anonKey) {
    throw new Error('Saknade miljövariabler: SUPABASE_URL och/eller SUPABASE_ANON_KEY')
  }

  return createClient(supabaseUrl, anonKey, {
    global: {
      headers: { Authorization: `Bearer ${authToken}` },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

/**
 * Extrahera och verifiera JWT från Authorization-header.
 * Returnerar token-strängen eller kastar fel.
 */
export function extractBearerToken(req: Request): string {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Saknar Authorization-header med Bearer-token.')
  }
  return authHeader.replace('Bearer ', '')
}
