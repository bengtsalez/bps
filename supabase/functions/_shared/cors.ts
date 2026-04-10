// Delade CORS-headers och OPTIONS-hantering för Edge Functions
// Används av alla Edge Functions i detta projekt.

/** Standard CORS-headers som tillåter anrop från webbklienten */
export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-ocr-secret',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

/**
 * Hantera preflight OPTIONS-anrop (CORS).
 * Anropa i början av varje Edge Function.
 */
export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  return null
}

/** Returnera JSON-svar med CORS-headers */
export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

/** Returnera felsvar med CORS-headers */
export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status)
}
