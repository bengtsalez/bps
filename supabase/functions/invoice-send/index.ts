// Edge Function: invoice-send
// Syfte: Generera PDF och skicka kundfaktura via e-post
// Ingen bokföring sker i denna funktion.

import { handleCors, jsonResponse, errorResponse } from '../_shared/cors.ts'
import { getAdminClient, getUserClient, extractBearerToken } from '../_shared/supabaseAdmin.ts'
import { invoiceSendSchema } from '../_shared/validators.ts'

/** Generera enkel PDF-bytesarray med pdf-lib (via CDN) */
async function generateInvoicePdf(invoice: {
  invoice_label: string
  issued_at: string | null
  due_at: string | null
  total_amount: number
  vat_amount: number | null
  currency: string
  customer: { name: string; orgno?: string; email?: string }
  items: Array<{
    description: string
    qty: number
    unit: string
    unit_price: number
    vat_rate: number
  }>
}): Promise<Uint8Array> {
  // Importera pdf-lib dynamiskt
  const { PDFDocument, rgb, StandardFonts } = await import('https://esm.sh/pdf-lib@1.17.1')

  const doc = await PDFDocument.create()
  const page = doc.addPage([595, 842]) // A4
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold)

  const { width, height } = page.getSize()
  let y = height - 50

  // ---- Rubrik ----
  page.drawText('FAKTURA', {
    x: 50,
    y,
    size: 24,
    font: boldFont,
    color: rgb(0.11, 0.31, 0.85),
  })

  page.drawText(invoice.invoice_label, {
    x: width - 200,
    y,
    size: 14,
    font,
    color: rgb(0.4, 0.4, 0.4),
  })

  y -= 40

  // ---- Kunduppgifter ----
  page.drawText('Kund:', { x: 50, y, size: 10, font: boldFont })
  y -= 15
  page.drawText(invoice.customer.name, { x: 50, y, size: 10, font })
  if (invoice.customer.orgno) {
    y -= 13
    page.drawText('Org.nr: ' + invoice.customer.orgno, { x: 50, y, size: 10, font })
  }
  if (invoice.customer.email) {
    y -= 13
    page.drawText('E-post: ' + invoice.customer.email, { x: 50, y, size: 10, font })
  }

  // ---- Fakturadatum och förfallodag ----
  const rightX = width - 200
  let rightY = height - 90
  if (invoice.issued_at) {
    page.drawText('Fakturadatum:', { x: rightX, y: rightY, size: 10, font: boldFont })
    page.drawText(invoice.issued_at, { x: rightX + 90, y: rightY, size: 10, font })
    rightY -= 15
  }
  if (invoice.due_at) {
    page.drawText('Förfallodatum:', { x: rightX, y: rightY, size: 10, font: boldFont })
    page.drawText(invoice.due_at, { x: rightX + 90, y: rightY, size: 10, font })
  }

  y -= 30

  // ---- Separator ----
  page.drawLine({
    start: { x: 50, y },
    end: { x: width - 50, y },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  })

  y -= 20

  // ---- Tabellhuvud ----
  const colDesc  = 50
  const colQty   = 300
  const colUnit  = 340
  const colPrice = 390
  const colVat   = 450
  const colTotal = 510

  page.drawText('Beskrivning',  { x: colDesc,  y, size: 9, font: boldFont })
  page.drawText('Antal',        { x: colQty,   y, size: 9, font: boldFont })
  page.drawText('Enhet',        { x: colUnit,  y, size: 9, font: boldFont })
  page.drawText('À-pris',       { x: colPrice, y, size: 9, font: boldFont })
  page.drawText('Moms %',       { x: colVat,   y, size: 9, font: boldFont })
  page.drawText('Belopp',       { x: colTotal, y, size: 9, font: boldFont })

  y -= 5
  page.drawLine({
    start: { x: 50, y },
    end: { x: width - 50, y },
    thickness: 0.5,
    color: rgb(0.8, 0.8, 0.8),
  })
  y -= 15

  // ---- Fakturarader ----
  for (const item of invoice.items) {
    const lineTotal = item.qty * item.unit_price
    page.drawText(item.description.substring(0, 45), { x: colDesc,  y, size: 9, font })
    page.drawText(item.qty.toString(),               { x: colQty,   y, size: 9, font })
    page.drawText(item.unit,                         { x: colUnit,  y, size: 9, font })
    page.drawText(item.unit_price.toFixed(2),        { x: colPrice, y, size: 9, font })
    page.drawText(item.vat_rate + '%',               { x: colVat,   y, size: 9, font })
    page.drawText(lineTotal.toFixed(2),              { x: colTotal, y, size: 9, font })
    y -= 15

    if (y < 100) break // Undvik overflow (MVP: inga sidbrytningar)
  }

  y -= 10
  page.drawLine({
    start: { x: 50, y },
    end: { x: width - 50, y },
    thickness: 0.5,
    color: rgb(0.8, 0.8, 0.8),
  })
  y -= 20

  // ---- Totaler ----
  const totalExVat = invoice.total_amount - (invoice.vat_amount ?? 0)
  page.drawText('Netto (exkl. moms):', { x: colPrice, y, size: 10, font: boldFont })
  page.drawText(totalExVat.toFixed(2) + ' ' + invoice.currency, { x: colTotal, y, size: 10, font })
  y -= 15

  if (invoice.vat_amount) {
    page.drawText('Moms:', { x: colPrice, y, size: 10, font: boldFont })
    page.drawText(invoice.vat_amount.toFixed(2) + ' ' + invoice.currency, { x: colTotal, y, size: 10, font })
    y -= 15
  }

  page.drawText('ATT BETALA:', { x: colPrice, y, size: 12, font: boldFont, color: rgb(0.11, 0.31, 0.85) })
  page.drawText(invoice.total_amount.toFixed(2) + ' ' + invoice.currency, { x: colTotal, y, size: 12, font: boldFont })

  // ---- Sidfot ----
  page.drawText('Systemet skapar inte bokföring – endast fakturadokument och status.',
    { x: 50, y: 30, size: 7, font, color: rgb(0.6, 0.6, 0.6) })

  return await doc.save()
}

/** Skicka e-post via vald provider */
async function sendEmail(opts: {
  to: string
  subject: string
  html: string
  pdfBytes: Uint8Array
  pdfFilename: string
}): Promise<void> {
  const provider = Deno.env.get('EMAIL_PROVIDER') ?? 'none'

  console.log(JSON.stringify({
    action: 'email_send_attempt',
    provider,
    to: opts.to,
  }))

  if (provider === 'resend') {
    const apiKey = Deno.env.get('RESEND_API_KEY')
    if (!apiKey) throw new Error('RESEND_API_KEY saknas.')

    const fromEmail = Deno.env.get('INVOICE_FROM_EMAIL') ?? 'noreply@example.com'

    // Konvertera PDF till base64
    const base64Pdf = btoa(String.fromCharCode(...opts.pdfBytes))

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        attachments: [{
          filename: opts.pdfFilename,
          content: base64Pdf,
        }],
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Resend fel: ${err}`)
    }
  } else if (provider === 'sendgrid') {
    // TODO: Implementera SendGrid
    const apiKey = Deno.env.get('SENDGRID_API_KEY')
    if (!apiKey) throw new Error('SENDGRID_API_KEY saknas.')
    console.log('SendGrid: stub – implementera med SendGrid Mail Send API')
  } else {
    // EMAIL_PROVIDER=none: logga istället för att skicka (lokalt test)
    console.log(JSON.stringify({
      action: 'email_send_skipped_no_provider',
      to: opts.to,
      subject: opts.subject,
    }))
  }
}

/** Huvud-handler för Edge Function */
Deno.serve(async (req: Request) => {
  // CORS preflight
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    // Autentisering
    const token = extractBearerToken(req)
    const userClient = getUserClient(token)

    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return errorResponse('Ej autentiserad.', 401)
    }

    // Validera input
    const body = await req.json()
    const input = invoiceSendSchema.parse(body)
    const { orgId, customerInvoiceId, toEmail } = input

    console.log(JSON.stringify({
      action: 'invoice_send_start',
      org_id: orgId,
      entity_id: customerInvoiceId,
    }))

    // Verifiera org-medlemskap
    const { data: membership } = await userClient
      .from('memberships')
      .select('id')
      .eq('org_id', orgId)
      .eq('user_id', user.id)
      .single()

    if (!membership) {
      return errorResponse('Åtkomst nekad: du är inte medlem i denna organisation.', 403)
    }

    const adminClient = getAdminClient()

    // Hämta faktura + kund + rader
    const { data: invoice, error: invError } = await adminClient
      .from('customer_invoices')
      .select(`
        *,
        customer:customers(*),
        items:customer_invoice_items(*)
      `)
      .eq('id', customerInvoiceId)
      .eq('org_id', orgId)
      .single()

    if (invError || !invoice) {
      return errorResponse('Kundfaktura hittades inte.', 404)
    }

    if (invoice.status === 'void') {
      return errorResponse('Fakturan är makulerad och kan inte skickas.', 400)
    }

    // Generera PDF
    const pdfBytes = await generateInvoicePdf({
      invoice_label: invoice.invoice_label,
      issued_at: invoice.issued_at,
      due_at: invoice.due_at,
      total_amount: Number(invoice.total_amount),
      vat_amount: invoice.vat_amount ? Number(invoice.vat_amount) : null,
      currency: invoice.currency,
      customer: invoice.customer,
      items: invoice.items,
    })

    // Ladda upp PDF till Storage
    const pdfPath = `${orgId}/customer-invoices/${customerInvoiceId}/invoice.pdf`
    const { error: uploadError } = await adminClient
      .storage
      .from('customer-invoices')
      .upload(pdfPath, pdfBytes, {
        contentType: 'application/pdf',
        upsert: true,
      })

    if (uploadError) {
      throw new Error(`PDF-upload misslyckades: ${uploadError.message}`)
    }

    // Registrera dokument i databasen
    const { data: docData } = await adminClient
      .from('documents')
      .insert({
        org_id: orgId,
        bucket: 'customer-invoices',
        path: pdfPath,
        mime: 'application/pdf',
        size: pdfBytes.length,
        uploaded_by: user.id,
      })
      .select('id')
      .single()

    // Skicka e-post
    await sendEmail({
      to: toEmail,
      subject: `Faktura ${invoice.invoice_label} från BPS`,
      html: `
        <h2>Faktura ${invoice.invoice_label}</h2>
        <p>Hej ${invoice.customer.name},</p>
        <p>Se bifogad faktura på <strong>${Number(invoice.total_amount).toFixed(2)} ${invoice.currency}</strong>.</p>
        ${invoice.due_at ? `<p>Förfallodatum: ${invoice.due_at}</p>` : ''}
        <hr>
        <p style="color:#666;font-size:12px;">
          Detta system skapar inte bokföring – endast fakturadokument och status.
        </p>
      `,
      pdfBytes,
      pdfFilename: `faktura-${invoice.invoice_label}.pdf`,
    })

    // Uppdatera fakturastatus
    await adminClient
      .from('customer_invoices')
      .update({
        status: 'sent',
        sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', customerInvoiceId)
      .eq('org_id', orgId)

    // Auditlogg
    await adminClient
      .from('activity_log')
      .insert({
        org_id: orgId,
        actor_user_id: user.id,
        entity: 'customer_invoice',
        entity_id: customerInvoiceId,
        action: 'customer_invoice_sent',
        data: {
          to_email: toEmail,
          invoice_label: invoice.invoice_label,
          document_id: docData?.id ?? null,
        },
      })

    console.log(JSON.stringify({
      action: 'invoice_send_complete',
      org_id: orgId,
      entity_id: customerInvoiceId,
    }))

    return jsonResponse({ status: 'sent', invoiceLabel: invoice.invoice_label })
  } catch (err) {
    console.error('invoice-send fel:', err)

    if (err && typeof err === 'object' && 'issues' in err) {
      return errorResponse('Ogiltig request: ' + JSON.stringify((err as { issues: unknown }).issues), 422)
    }

    return errorResponse(String(err), 500)
  }
})
