-- MVP: ingen bokföring, ingen kontoplan, inga verifikat.
-- Migration B: Skapa enum-typer, tabeller och index
-- Multi-tenant: varje tabell har org_id som kopplar data till organisation.

-- ============================================================
-- ENUM-TYPER
-- ============================================================

-- Roll i organisation
create type public.membership_role as enum ('owner', 'admin', 'member');

-- Projektstatus
create type public.project_status as enum ('active', 'paused', 'completed', 'archived');

-- Typ av tidpost
create type public.time_entry_type as enum ('manual', 'clock');

-- Status för leverantörsfaktura (attest-flöde)
create type public.vendor_invoice_status as enum ('new', 'needs_review', 'approved', 'rejected');

-- Status för OCR-jobb
create type public.ocr_job_status as enum ('queued', 'processing', 'done', 'failed');

-- Status för kundfaktura
create type public.customer_invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'void');


-- ============================================================
-- TABELL 1: organisations
-- Representerar ett byggföretag/organisation (tenant)
-- ============================================================
create table public.organizations (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null,
  org_code    text        not null,       -- Kort kod, t.ex. "ABC" – används i projektetiketter
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint  organizations_org_code_check check (length(org_code) between 2 and 10)
);

comment on table public.organizations is 'Organisationer (tenants) i systemet. Ingen bokföring.';
comment on column public.organizations.org_code is 'Kort organisationskod, används i projektetiketter, t.ex. ABC-2026-0001';


-- ============================================================
-- TABELL 2: memberships
-- Kopplar användare (auth.users) till organisationer
-- ============================================================
create table public.memberships (
  id          uuid              primary key default gen_random_uuid(),
  org_id      uuid              not null references public.organizations(id) on delete cascade,
  user_id     uuid              not null,   -- Refererar auth.users
  role        membership_role   not null default 'member',
  created_at  timestamptz       not null default now(),
  unique(org_id, user_id)
);

comment on table public.memberships is 'Kopplar användare till organisationer med roll (owner/admin/member).';


-- ============================================================
-- TABELL 3: profiles
-- Utökad användarprofil (utöver auth.users)
-- ============================================================
create table public.profiles (
  user_id       uuid    primary key,    -- Refererar auth.users.id
  display_name  text,
  phone         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is 'Användarprofiler – display-namn och kontaktuppgifter.';


-- ============================================================
-- TABELL 4: project_sequences
-- Räknare för projektnummer per organisation (atomär increment)
-- ============================================================
create table public.project_sequences (
  org_id   uuid  primary key references public.organizations(id) on delete cascade,
  next_no  int   not null default 1
);

comment on table public.project_sequences is 'Löpnummerräknare för projekt per organisation.';


-- ============================================================
-- TABELL 5: customers
-- Kunder som man kan fakturera (skapas före projects-tabellen för FK)
-- ============================================================
create table public.customers (
  id          uuid        primary key default gen_random_uuid(),
  org_id      uuid        not null references public.organizations(id) on delete cascade,
  name        text        not null,
  orgno       text,                  -- Organisationsnummer
  email       text,
  address     jsonb,                 -- { street, city, zip, country }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.customers is 'Kunder som kan kopplas till projekt och faktureras. Ingen bokföring.';


-- ============================================================
-- TABELL 6: projects
-- Byggprojekt med unika löpnummer per organisation
-- ============================================================
create table public.projects (
  id             uuid            primary key default gen_random_uuid(),
  org_id         uuid            not null references public.organizations(id) on delete cascade,
  project_no     int             not null,
  project_label  text            not null,   -- T.ex. ABC-2026-0001
  name           text            not null,
  status         project_status  not null default 'active',
  customer_id    uuid            references public.customers(id) on delete set null,
  created_at     timestamptz     not null default now(),
  updated_at     timestamptz     not null default now(),
  unique(org_id, project_no),
  unique(org_id, project_label)
);

comment on table public.projects is 'Byggprojekt – unika projektnummer och etiketter per organisation.';
comment on column public.projects.project_label is 'Läsbart projektnummer, t.ex. ABC-2026-0001';


-- ============================================================
-- TABELL 7: time_entries
-- Tidposter – antingen stämplade (clock) eller manuella
-- ============================================================
create table public.time_entries (
  id          uuid              primary key default gen_random_uuid(),
  org_id      uuid              not null references public.organizations(id) on delete cascade,
  project_id  uuid              not null references public.projects(id) on delete cascade,
  user_id     uuid              not null,   -- auth.users
  type        time_entry_type   not null,
  started_at  timestamptz       not null,
  ended_at    timestamptz,
  minutes     int               not null default 0,
  note        text,
  created_at  timestamptz       not null default now(),
  updated_at  timestamptz       not null default now()
);

comment on table public.time_entries is 'Tidposter per projekt. Stämplade eller manuella.';


-- ============================================================
-- TABELL 8: time_entry_events
-- Auditlogg för stämpling (clock in/out/edit)
-- ============================================================
create table public.time_entry_events (
  id              uuid        primary key default gen_random_uuid(),
  org_id          uuid        not null references public.organizations(id) on delete cascade,
  time_entry_id   uuid        not null references public.time_entries(id) on delete cascade,
  event           text        not null,       -- clock_in | clock_out | edit | create_manual
  at              timestamptz not null default now(),
  actor_user_id   uuid        not null,
  payload         jsonb       not null default '{}'::jsonb
);

comment on table public.time_entry_events is 'Auditlogg för stämplingsåtgärder per tidpost.';


-- ============================================================
-- TABELL 9: documents
-- Metadata för filer i Supabase Storage
-- ============================================================
create table public.documents (
  id            uuid        primary key default gen_random_uuid(),
  org_id        uuid        not null references public.organizations(id) on delete cascade,
  bucket        text        not null,
  path          text        not null,         -- Sökväg i Storage-bucket
  mime          text        not null,
  size          bigint      not null,
  sha256        text,                          -- Checksumma (valfri)
  uploaded_by   uuid        not null,          -- auth.users
  created_at    timestamptz not null default now(),
  unique(bucket, path)
);

comment on table public.documents is 'Metadata för filer uppladdade till Supabase Storage.';


-- ============================================================
-- TABELL 10: project_documents
-- Koppling projekt ↔ dokument med valfri tagg
-- ============================================================
create table public.project_documents (
  project_id   uuid  not null references public.projects(id) on delete cascade,
  document_id  uuid  not null references public.documents(id) on delete cascade,
  tag          text,
  primary key (project_id, document_id)
);

comment on table public.project_documents is 'Kopplar dokument till projekt.';


-- ============================================================
-- TABELL 11: vendor_invoices
-- Leverantörsfakturor – projektkostnad med attestflöde.
-- INGEN bokföring: inga konton, inga verifikat.
-- ============================================================
create table public.vendor_invoices (
  id               uuid                  primary key default gen_random_uuid(),
  org_id           uuid                  not null references public.organizations(id) on delete cascade,
  project_id       uuid                  references public.projects(id) on delete set null,
  supplier_name    text,
  invoice_no       text,
  invoice_date     date,
  due_date         date,
  total_amount     numeric(12,2),
  vat_amount       numeric(12,2),
  ocr_reference    text,                  -- Betalningsreferens (OCR-kod)
  bankgiro         text,
  status           vendor_invoice_status not null default 'new',
  created_at       timestamptz           not null default now(),
  updated_at       timestamptz           not null default now()
);

comment on table public.vendor_invoices is 'Leverantörsfakturor med attestflöde. Ingen bokföring.';


-- ============================================================
-- TABELL 12: vendor_invoice_documents
-- Kopplar fakturadokument (PDF/bild) till leverantörsfaktura
-- ============================================================
create table public.vendor_invoice_documents (
  vendor_invoice_id   uuid  not null references public.vendor_invoices(id) on delete cascade,
  document_id         uuid  not null references public.documents(id) on delete cascade,
  kind                text  not null default 'original',  -- original | attachment
  primary key (vendor_invoice_id, document_id)
);

comment on table public.vendor_invoice_documents is 'Kopplar dokument (PDF/bild) till leverantörsfaktura.';


-- ============================================================
-- TABELL 13: ocr_jobs
-- OCR-jobb som körs mot externa OCR-providers
-- ============================================================
create table public.ocr_jobs (
  id                  uuid            primary key default gen_random_uuid(),
  org_id              uuid            not null references public.organizations(id) on delete cascade,
  vendor_invoice_id   uuid            not null references public.vendor_invoices(id) on delete cascade,
  provider            text            not null,   -- azure | aws | google | klippa | tesseract
  status              ocr_job_status  not null default 'queued',
  requested_at        timestamptz     not null default now(),
  completed_at        timestamptz,
  error               text
);

comment on table public.ocr_jobs is 'OCR-jobb för att läsa leverantörsfakturor med extern provider.';


-- ============================================================
-- TABELL 14: ocr_extractions
-- Rådata och normaliserat resultat från OCR
-- ============================================================
create table public.ocr_extractions (
  id           uuid        primary key default gen_random_uuid(),
  org_id       uuid        not null references public.organizations(id) on delete cascade,
  ocr_job_id   uuid        not null references public.ocr_jobs(id) on delete cascade,
  raw          jsonb       not null,        -- Rå respons från OCR-provider
  normalized   jsonb       not null,        -- Standardiserade fält
  confidence   jsonb,                       -- Konfidenspoäng per fält
  created_at   timestamptz not null default now()
);

comment on table public.ocr_extractions is 'Extraherat och normaliserat OCR-resultat.';


-- ============================================================
-- TABELL 15: customer_invoices
-- Kundfakturor. INGEN bokföring.
-- ============================================================
create table public.customer_invoices (
  id               uuid                    primary key default gen_random_uuid(),
  org_id           uuid                    not null references public.organizations(id) on delete cascade,
  customer_id      uuid                    not null references public.customers(id) on delete restrict,
  project_id       uuid                    references public.projects(id) on delete set null,
  invoice_label    text                    not null,  -- T.ex. INV-2026-0001
  status           customer_invoice_status not null default 'draft',
  currency         text                    not null default 'SEK',
  issued_at        date,
  due_at           date,
  total_amount     numeric(12,2)           not null default 0,
  vat_amount       numeric(12,2),
  sent_at          timestamptz,
  created_at       timestamptz             not null default now(),
  updated_at       timestamptz             not null default now()
);

comment on table public.customer_invoices is 'Kundfakturor – skapas och skickas. Ingen bokföring.';


-- ============================================================
-- TABELL 16: customer_invoice_items
-- Fakturarader (tid, material eller manuellt)
-- ============================================================
create table public.customer_invoice_items (
  id                    uuid          primary key default gen_random_uuid(),
  org_id                uuid          not null references public.organizations(id) on delete cascade,
  customer_invoice_id   uuid          not null references public.customer_invoices(id) on delete cascade,
  source_type           text          not null,  -- time | material | manual
  source_id             uuid,                    -- Referens till source (t.ex. time_entry_id)
  description           text          not null,
  qty                   numeric(12,2) not null default 1,
  unit                  text          not null default 'st',
  unit_price            numeric(12,2) not null default 0,
  vat_rate              numeric(5,2)  not null default 25  -- Momssats i procent
);

comment on table public.customer_invoice_items is 'Rader på kundfaktura. Ingen bokföring – enbart fakturadokument.';


-- ============================================================
-- TABELL 17: activity_log
-- Generell auditlogg för viktiga händelser
-- ============================================================
create table public.activity_log (
  id              uuid        primary key default gen_random_uuid(),
  org_id          uuid        not null references public.organizations(id) on delete cascade,
  actor_user_id   uuid        not null,
  entity          text        not null,    -- T.ex. 'vendor_invoice', 'project'
  entity_id       uuid        not null,
  action          text        not null,    -- T.ex. 'approved', 'rejected', 'sent'
  at              timestamptz not null default now(),
  data            jsonb       not null default '{}'::jsonb
);

comment on table public.activity_log is 'Auditlogg för alla viktiga händelser i systemet.';


-- ============================================================
-- INDEX för prestanda
-- ============================================================

-- Projekt
create index idx_projects_org_created      on public.projects(org_id, created_at desc);
create index idx_projects_org_status        on public.projects(org_id, status);

-- Tidposter
create index idx_time_entries_org_proj_start on public.time_entries(org_id, project_id, started_at desc);
create index idx_time_entries_org_user_start  on public.time_entries(org_id, user_id, started_at desc);

-- Leverantörsfakturor
create index idx_vendor_invoices_org_status  on public.vendor_invoices(org_id, status);
create index idx_vendor_invoices_org_project on public.vendor_invoices(org_id, project_id);

-- Kundfakturor
create index idx_customer_invoices_org_status on public.customer_invoices(org_id, status);

-- OCR
create index idx_ocr_jobs_org_status on public.ocr_jobs(org_id, status);

-- Auditlogg
create index idx_activity_log_org_at       on public.activity_log(org_id, at desc);
create index idx_activity_log_entity        on public.activity_log(entity, entity_id);
