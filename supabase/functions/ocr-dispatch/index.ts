// Edge Function: ocr-dispatch
// Syfte: Starta OCR-jobb för en leverantörsfaktura
// Ingen bokföring sker i denna funktion.

import { handleCors, jsonResponse, errorResponse } from '../_shared/cors.ts'
import { getAdminClient, getUserClient, extractBearerToken } from '../_shared/supabaseAdmin.ts'
import { ocrDispatchSchema } from '../_shared/validators.ts'

/** Providerresultat från dispatch */
interface DispatchResult {
  providerJobId?: string
  callbackMode: 'webhook' | 'poll'
}

/**
 * Skicka dokument till vald OCR-provider.
 * Mönster: provider-interface med stubs för varje provider.
 */
async function dispatchToProvider(
  provider: string,
  signedUrl: string,
  jobId: string
): Promise<DispatchResult> {
  console.log(JSON.stringify({
    action: 'ocr_dispatch_to_provider',
    provider,
    jobId,
  }))

  switch (provider) {
    case 'azure': {
      // TODO: Implementera Azure Document Intelligence (invoice-model)
      // Endpoint: process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
      // Key: process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY
      // Anrop: POST {endpoint}/formrecognizer/documentModels/prebuilt-invoice:analyze
      console.log('Azure Document Intelligence: stub – implementera med @azure/ai-form-recognizer')
      return { callbackMode: 'poll' }
    }

    case 'aws': {
      // TODO: Implementera AWS Textract AnalyzeExpense
      // Anrop: textract.analyzeExpense({ Document: { S3Object: {...} } })
      console.log('AWS Textract: stub – implementera med @aws-sdk/client-textract')
      return { callbackMode: 'webhook' }
    }

    case 'google': {
      // TODO: Implementera Google Document AI
      // Anrop: POST https://documentai.googleapis.com/v1/projects/{id}/locations/{loc}/processors/{id}:process
      console.log('Google Document AI: stub – implementera med googleapis')
      return { callbackMode: 'poll' }
    }

    case 'klippa': {
      // TODO: Implementera Klippa OCR API
      // Endpoint: Deno.env.get('KLIPPA_ENDPOINT')
      // Header: X-Auth-Key: Deno.env.get('KLIPPA_API_KEY')
      console.log('Klippa OCR: stub – implementera med Klippa REST API')
      return { callbackMode: 'webhook' }
    }

    case 'selfhost':
    case 'tesseract': {
      // Självhostad OCR (t.ex. Tesseract via REST-wrapper)
      const selfHostUrl = Deno.env.get('OCR_SELF_HOST_URL')
      const selfHostToken = Deno.env.get('OCR_SELF_HOST_TOKEN')

      if (!selfHostUrl) {
        throw new Error('OCR_SELF_HOST_URL saknas i miljövariabler.')
      }

      const response = await fetch(selfHostUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(selfHostToken ? { 'Authorization': `Bearer ${selfHostToken}` } : {}),
        },
        body: JSON.stringify({
          url: signedUrl,
          jobId,
        }),
      })

      if (!response.ok) {
        throw new Error(`Självhostad OCR svarade med status ${response.status}`)
      }

      const result = await response.json()
      return { providerJobId: result.jobId, callbackMode: 'webhook' }
    }

    case 'none':
    default: {
      // Ingen OCR-provider konfigurerad (lokalt test)
      console.log('OCR_PROVIDER=none – inget OCR-anrop görs')
      return { callbackMode: 'poll' }
    }
  }
}

/** Huvud-handler för Edge Function */
Deno.serve(async (req: Request) => {
  // CORS preflight
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    // Autentisering: extrahera och verifiera JWT
    const token = extractBearerToken(req)
    const userClient = getUserClient(token)

    // Verifiera att användaren är inloggad
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return errorResponse('Ej autentiserad.', 401)
    }

    // Validera request body
    const body = await req.json()
    const input = ocrDispatchSchema.parse(body)

    const { orgId, vendorInvoiceId, documentId } = input

    console.log(JSON.stringify({
      action: 'ocr_dispatch_start',
      org_id: orgId,
      entity_id: vendorInvoiceId,
    }))

    // Kontrollera org-medlemskap
    const { data: membership } = await userClient
      .from('memberships')
      .select('id')
      .eq('org_id', orgId)
      .eq('user_id', user.id)
      .single()

    if (!membership) {
      return errorResponse('Åtkomst nekad: du är inte medlem i denna organisation.', 403)
    }

    // Hämta dokumentmetadata
    const adminClient = getAdminClient()

    const { data: document, error: docError } = await adminClient
      .from('documents')
      .select('bucket, path, mime')
      .eq('id', documentId)
      .eq('org_id', orgId)
      .single()

    if (docError || !document) {
      return errorResponse('Dokumentet hittades inte.', 404)
    }

    // Skapa signerad URL till Storage-objektet (24 timmar)
    const { data: signedUrlData, error: signedUrlError } = await adminClient
      .storage
      .from(document.bucket)
      .createSignedUrl(document.path, 86400)

    if (signedUrlError || !signedUrlData?.signedUrl) {
      return errorResponse('Kunde inte skapa signerad URL för dokumentet.', 500)
    }

    const signedUrl = signedUrlData.signedUrl
    const provider = Deno.env.get('OCR_PROVIDER') ?? 'none'

    // Skapa OCR-jobb i databasen
    const { data: job, error: jobError } = await adminClient
      .from('ocr_jobs')
      .insert({
        org_id: orgId,
        vendor_invoice_id: vendorInvoiceId,
        provider,
        status: 'queued',
      })
      .select('id')
      .single()

    if (jobError || !job) {
      return errorResponse('Kunde inte skapa OCR-jobb.', 500)
    }

    // Skicka till provider
    let dispatchResult: DispatchResult
    try {
      dispatchResult = await dispatchToProvider(provider, signedUrl, job.id)

      // Uppdatera status till processing
      await adminClient
        .from('ocr_jobs')
        .update({ status: 'processing' })
        .eq('id', job.id)
    } catch (providerError) {
      // Markera jobbet som misslyckat
      await adminClient
        .from('ocr_jobs')
        .update({
          status: 'failed',
          error: String(providerError),
          completed_at: new Date().toISOString(),
        })
        .eq('id', job.id)

      return errorResponse(`OCR-provider fel: ${String(providerError)}`, 502)
    }

    console.log(JSON.stringify({
      action: 'ocr_dispatch_complete',
      org_id: orgId,
      entity_id: vendorInvoiceId,
      jobId: job.id,
      provider,
      callbackMode: dispatchResult.callbackMode,
    }))

    return jsonResponse({
      ocrJobId: job.id,
      status: 'processing',
      provider,
      callbackMode: dispatchResult.callbackMode,
    })
  } catch (err) {
    console.error('ocr-dispatch fel:', err)

    // Zod-valideringsfel
    if (err && typeof err === 'object' && 'issues' in err) {
      return errorResponse('Ogiltig request: ' + JSON.stringify((err as { issues: unknown }).issues), 422)
    }

    return errorResponse(String(err), 500)
  }
})
