// Gemensamma Zod-valideringsscheman för Edge Functions
// Alla fält och felmeddelanden är på svenska.

// Notera: Zod importeras via esm.sh i Deno-miljö
import { z } from 'https://esm.sh/zod@3'

/** UUID-validering */
export const uuidSchema = z.string().uuid('Ogiltigt UUID-format.')

/** Schema för OCR-dispatch-anrop */
export const ocrDispatchSchema = z.object({
  orgId: uuidSchema,
  vendorInvoiceId: uuidSchema,
  documentId: uuidSchema,
})

/** Schema för OCR-callback (normaliserat resultat) */
export const ocrCallbackSchema = z.object({
  orgId: uuidSchema,
  ocrJobId: uuidSchema,
  vendorInvoiceId: uuidSchema,
  /** Rå respons från OCR-providern (valfri struktur) */
  raw: z.record(z.unknown()),
  /** Normaliserade fält (standardiserat format) */
  normalized: z.object({
    supplier_name: z.string().optional(),
    invoice_no: z.string().optional(),
    invoice_date: z.string().optional(),      // ISO-datum YYYY-MM-DD
    due_date: z.string().optional(),          // ISO-datum YYYY-MM-DD
    total_amount: z.number().optional(),
    vat_amount: z.number().optional(),
    bankgiro: z.string().optional(),
    ocr_reference: z.string().optional(),
    project_label_guess: z.string().optional(), // T.ex. "ABC-2026-0001"
  }),
  /** Konfidenspoäng per fält (valfritt) */
  confidence: z.record(z.number()).optional(),
  /** Om jobbet misslyckades */
  failed: z.boolean().optional(),
  error: z.string().optional(),
})

/** Schema för att skicka kundfaktura */
export const invoiceSendSchema = z.object({
  orgId: uuidSchema,
  customerInvoiceId: uuidSchema,
  toEmail: z.string().email('Ogiltig e-postadress.'),
})

export type OcrDispatchInput = z.infer<typeof ocrDispatchSchema>
export type OcrCallbackInput = z.infer<typeof ocrCallbackSchema>
export type InvoiceSendInput = z.infer<typeof invoiceSendSchema>
