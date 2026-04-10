// Edge Function: ocr-callback
// Syfte: Ta emot webhook/callback från OCR-provider och spara resultatet
// Ingen bokföring sker i denna funktion.

import { handleCors, jsonResponse, errorResponse } from '../_shared/cors.ts'
import { getAdminClient } from '../_shared/supabaseAdmin.ts'
import { ocrCallbackSchema } from '../_shared/validators.ts'

/** Huvud-handler för Edge Function */
Deno.serve(async (req: Request) => {
  // CORS preflight
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    // Verifiera webhook-signatur om OCR_WEBHOOK_SECRET är satt (MVP: enkel shared secret)
    const webhookSecret = Deno.env.get('OCR_WEBHOOK_SECRET')
    if (webhookSecret) {
      const providedSecret = req.headers.get('X-OCR-Secret')
      if (providedSecret !== webhookSecret) {
        return errorResponse('Ogiltig webhook-signatur.', 401)
      }
    }

    // Validera request body
    const body = await req.json()
    const input = ocrCallbackSchema.parse(body)

    const { orgId, ocrJobId, vendorInvoiceId, raw, normalized, confidence, failed, error } = input

    console.log(JSON.stringify({
      action: 'ocr_callback_received',
      org_id: orgId,
      entity_id: vendorInvoiceId,
      ocrJobId,
      failed: failed ?? false,
    }))

    const adminClient = getAdminClient()

    // Uppdatera OCR-jobbets status
    const jobStatus = failed ? 'failed' : 'done'
    await adminClient
      .from('ocr_jobs')
      .update({
        status: jobStatus,
        completed_at: new Date().toISOString(),
        error: failed ? (error ?? 'Okänt fel från OCR-provider') : null,
      })
      .eq('id', ocrJobId)
      .eq('org_id', orgId)

    if (failed) {
      // Uppdatera fakturastatus om OCR misslyckades
      await adminClient
        .from('vendor_invoices')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', vendorInvoiceId)
        .eq('org_id', orgId)

      return jsonResponse({ status: 'failed', ocrJobId })
    }

    // Spara extraherat resultat
    await adminClient
      .from('ocr_extractions')
      .insert({
        org_id: orgId,
        ocr_job_id: ocrJobId,
        raw,
        normalized,
        confidence: confidence ?? null,
      })

    // Bygg uppdatering av leverantörsfaktura med normaliserade fält
    const invoiceUpdate: Record<string, unknown> = {
      status: 'needs_review',
      updated_at: new Date().toISOString(),
    }

    if (normalized.supplier_name) invoiceUpdate.supplier_name = normalized.supplier_name
    if (normalized.invoice_no)    invoiceUpdate.invoice_no    = normalized.invoice_no
    if (normalized.invoice_date)  invoiceUpdate.invoice_date  = normalized.invoice_date
    if (normalized.due_date)      invoiceUpdate.due_date      = normalized.due_date
    if (normalized.total_amount != null) invoiceUpdate.total_amount = normalized.total_amount
    if (normalized.vat_amount != null)   invoiceUpdate.vat_amount   = normalized.vat_amount
    if (normalized.bankgiro)      invoiceUpdate.bankgiro      = normalized.bankgiro
    if (normalized.ocr_reference) invoiceUpdate.ocr_reference = normalized.ocr_reference

    // Best effort: försök matcha projektetikett mot befintliga projekt
    if (normalized.project_label_guess) {
      const { data: matchedProject } = await adminClient
        .from('projects')
        .select('id')
        .eq('org_id', orgId)
        .eq('project_label', normalized.project_label_guess)
        .single()

      if (matchedProject) {
        invoiceUpdate.project_id = matchedProject.id
        console.log(JSON.stringify({
          action: 'ocr_project_label_matched',
          org_id: orgId,
          entity_id: vendorInvoiceId,
          project_label_guess: normalized.project_label_guess,
          matched_project_id: matchedProject.id,
        }))
      }
    }

    // Uppdatera leverantörsfakturan
    await adminClient
      .from('vendor_invoices')
      .update(invoiceUpdate)
      .eq('id', vendorInvoiceId)
      .eq('org_id', orgId)

    // Skriv auditlogg
    await adminClient
      .from('activity_log')
      .insert({
        org_id: orgId,
        actor_user_id: '00000000-0000-0000-0000-000000000000', // System-actor
        entity: 'vendor_invoice',
        entity_id: vendorInvoiceId,
        action: 'ocr_completed',
        data: {
          ocr_job_id: ocrJobId,
          supplier_name: normalized.supplier_name,
          total_amount: normalized.total_amount,
        },
      })

    console.log(JSON.stringify({
      action: 'ocr_callback_complete',
      org_id: orgId,
      entity_id: vendorInvoiceId,
      ocrJobId,
    }))

    return jsonResponse({ status: 'done', ocrJobId })
  } catch (err) {
    console.error('ocr-callback fel:', err)

    if (err && typeof err === 'object' && 'issues' in err) {
      return errorResponse('Ogiltig request: ' + JSON.stringify((err as { issues: unknown }).issues), 422)
    }

    return errorResponse(String(err), 500)
  }
})
