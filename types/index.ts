// Delade TypeScript-typer för BPS Projekthantering
// Ingen bokföring – inga bokföringstyper finns här.

// ============================================================
// Enum-typer (speglar Postgres-enum i databasen)
// ============================================================

export type MembershipRole = 'owner' | 'admin' | 'member'

export type ProjectStatus = 'active' | 'paused' | 'completed' | 'archived'

export type TimeEntryType = 'manual' | 'clock'

export type VendorInvoiceStatus = 'new' | 'needs_review' | 'approved' | 'rejected'

export type OcrJobStatus = 'queued' | 'processing' | 'done' | 'failed'

export type CustomerInvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'void'

// ============================================================
// Databasmodeller
// ============================================================

export interface Organization {
  id: string
  name: string
  org_code: string
  created_at: string
  updated_at: string
}

export interface Membership {
  id: string
  org_id: string
  user_id: string
  role: MembershipRole
  created_at: string
}

export interface Profile {
  user_id: string
  display_name: string | null
  phone: string | null
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  org_id: string
  project_no: number
  project_label: string
  name: string
  status: ProjectStatus
  customer_id: string | null
  created_at: string
  updated_at: string
}

export interface TimeEntry {
  id: string
  org_id: string
  project_id: string
  user_id: string
  type: TimeEntryType
  started_at: string
  ended_at: string | null
  minutes: number
  note: string | null
  created_at: string
  updated_at: string
}

export interface Document {
  id: string
  org_id: string
  bucket: string
  path: string
  mime: string
  size: number
  sha256: string | null
  uploaded_by: string
  created_at: string
}

export interface VendorInvoice {
  id: string
  org_id: string
  project_id: string | null
  supplier_name: string | null
  invoice_no: string | null
  invoice_date: string | null
  due_date: string | null
  total_amount: number | null
  vat_amount: number | null
  ocr_reference: string | null
  bankgiro: string | null
  status: VendorInvoiceStatus
  created_at: string
  updated_at: string
}

export interface OcrJob {
  id: string
  org_id: string
  vendor_invoice_id: string
  provider: string
  status: OcrJobStatus
  requested_at: string
  completed_at: string | null
  error: string | null
}

export interface OcrExtraction {
  id: string
  org_id: string
  ocr_job_id: string
  raw: Record<string, unknown>
  normalized: NormalizedOcrResult
  confidence: Record<string, number> | null
  created_at: string
}

/** Standardiserade OCR-fält från alla providers */
export interface NormalizedOcrResult {
  supplier_name?: string
  invoice_no?: string
  invoice_date?: string
  due_date?: string
  total_amount?: number
  vat_amount?: number
  bankgiro?: string
  ocr_reference?: string
  project_label_guess?: string
}

export interface Customer {
  id: string
  org_id: string
  name: string
  orgno: string | null
  email: string | null
  address: CustomerAddress | null
  created_at: string
  updated_at: string
}

export interface CustomerAddress {
  street?: string
  city?: string
  zip?: string
  country?: string
}

export interface CustomerInvoice {
  id: string
  org_id: string
  customer_id: string
  project_id: string | null
  invoice_label: string
  status: CustomerInvoiceStatus
  currency: string
  issued_at: string | null
  due_at: string | null
  total_amount: number
  vat_amount: number | null
  sent_at: string | null
  created_at: string
  updated_at: string
}

export interface CustomerInvoiceItem {
  id: string
  org_id: string
  customer_invoice_id: string
  source_type: 'time' | 'material' | 'manual'
  source_id: string | null
  description: string
  qty: number
  unit: string
  unit_price: number
  vat_rate: number
}

export interface ActivityLog {
  id: string
  org_id: string
  actor_user_id: string
  entity: string
  entity_id: string
  action: string
  at: string
  data: Record<string, unknown>
}

// ============================================================
// UI-hjälptyper
// ============================================================

/** Tillståndstyp för asynkrona operationer */
export interface AsyncState {
  loading: boolean
  error: string | null
}

/** Form-fel per fält */
export type FormErrors = Record<string, string>
