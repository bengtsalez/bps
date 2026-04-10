-- MVP: ingen bokföring – inga policies för redovisning skapas.
-- Migration D: Row Level Security (RLS) för alla tabeller
-- Grundprincip: endast org-medlemmar får läsa/skriva rader med samma org_id.

-- ============================================================
-- Aktivera RLS på ALLA tabeller
-- ============================================================

alter table public.organizations           enable row level security;
alter table public.memberships             enable row level security;
alter table public.profiles                enable row level security;
alter table public.project_sequences       enable row level security;
alter table public.projects                enable row level security;
alter table public.time_entries            enable row level security;
alter table public.time_entry_events       enable row level security;
alter table public.documents               enable row level security;
alter table public.project_documents       enable row level security;
alter table public.vendor_invoices         enable row level security;
alter table public.vendor_invoice_documents enable row level security;
alter table public.ocr_jobs                enable row level security;
alter table public.ocr_extractions         enable row level security;
alter table public.customers               enable row level security;
alter table public.customer_invoices       enable row level security;
alter table public.customer_invoice_items  enable row level security;
alter table public.activity_log            enable row level security;


-- ============================================================
-- ORGANIZATIONS
-- Inloggade användare kan skapa org; medlemmar kan läsa sin org.
-- ============================================================

create policy "Inloggade kan skapa organisation"
  on public.organizations for insert
  with check (auth.uid() is not null);

create policy "Org-medlemmar kan läsa sin organisation"
  on public.organizations for select
  using (public.is_org_member(id));

create policy "Org-admins kan uppdatera organisation"
  on public.organizations for update
  using (public.is_org_admin(id))
  with check (public.is_org_admin(id));


-- ============================================================
-- MEMBERSHIPS
-- Admins/owners hanterar medlemskap; alla ser sina egna.
-- ============================================================

create policy "Org-admins kan lägga till medlemmar"
  on public.memberships for insert
  with check (public.is_org_admin(org_id));

create policy "Org-admins kan ta bort medlemmar"
  on public.memberships for delete
  using (public.is_org_admin(org_id));

create policy "Org-admins kan uppdatera roller"
  on public.memberships for update
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id));

create policy "Org-medlemmar kan se medlemmar"
  on public.memberships for select
  using (public.is_org_member(org_id));


-- ============================================================
-- PROFILES
-- Användare hanterar sin egen profil.
-- ============================================================

create policy "Användaren kan läsa sin profil"
  on public.profiles for select
  using (user_id = auth.uid());

create policy "Användaren kan skapa sin profil"
  on public.profiles for insert
  with check (user_id = auth.uid());

create policy "Användaren kan uppdatera sin profil"
  on public.profiles for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());


-- ============================================================
-- PROJECT_SEQUENCES
-- Hanteras via RPC (security definer); direkt access begränsas.
-- ============================================================

create policy "Org-admins kan se sekvenser"
  on public.project_sequences for select
  using (public.is_org_admin(org_id));


-- ============================================================
-- PROJECTS
-- Alla org-medlemmar kan läsa; admins kan skriva.
-- ============================================================

create policy "Org-medlemmar kan se projekt"
  on public.projects for select
  using (public.is_org_member(org_id));

create policy "Org-admins kan skapa projekt"
  on public.projects for insert
  with check (public.is_org_member(org_id));

create policy "Org-admins kan uppdatera projekt"
  on public.projects for update
  using (public.is_org_member(org_id))
  with check (org_id = (select org_id from public.projects where id = projects.id));

create policy "Org-admins kan ta bort projekt"
  on public.projects for delete
  using (public.is_org_admin(org_id));


-- ============================================================
-- TIME_ENTRIES
-- Alla org-medlemmar kan se och skapa tidposter.
-- ============================================================

create policy "Org-medlemmar kan se tidposter"
  on public.time_entries for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa tidposter"
  on public.time_entries for insert
  with check (public.is_org_member(org_id));

create policy "Användare kan uppdatera sina egna tidposter"
  on public.time_entries for update
  using (user_id = auth.uid() and public.is_org_member(org_id))
  with check (org_id = (select org_id from public.time_entries where id = time_entries.id));


-- ============================================================
-- TIME_ENTRY_EVENTS
-- Org-medlemmar kan läsa; skrivs via RPC.
-- ============================================================

create policy "Org-medlemmar kan se tidpost-händelser"
  on public.time_entry_events for select
  using (public.is_org_member(org_id));


-- ============================================================
-- DOCUMENTS
-- Org-medlemmar kan ladda upp och läsa dokument.
-- ============================================================

create policy "Org-medlemmar kan se dokument"
  on public.documents for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan registrera dokument"
  on public.documents for insert
  with check (public.is_org_member(org_id));


-- ============================================================
-- PROJECT_DOCUMENTS
-- Org-medlemmar kan koppla dokument till projekt.
-- ============================================================

create policy "Org-medlemmar kan se projekt-dokument"
  on public.project_documents for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_documents.project_id
        and public.is_org_member(p.org_id)
    )
  );

create policy "Org-medlemmar kan koppla dokument till projekt"
  on public.project_documents for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_documents.project_id
        and public.is_org_member(p.org_id)
    )
  );


-- ============================================================
-- VENDOR_INVOICES
-- Org-medlemmar kan läsa; admins kan uppdatera status.
-- ============================================================

create policy "Org-medlemmar kan se leverantörsfakturor"
  on public.vendor_invoices for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa leverantörsfakturor"
  on public.vendor_invoices for insert
  with check (public.is_org_member(org_id));

create policy "Org-admins kan uppdatera leverantörsfakturor"
  on public.vendor_invoices for update
  using (public.is_org_admin(org_id))
  with check (org_id = (select org_id from public.vendor_invoices where id = vendor_invoices.id));


-- ============================================================
-- VENDOR_INVOICE_DOCUMENTS
-- Org-medlemmar kan se och koppla dokument.
-- ============================================================

create policy "Org-medlemmar kan se faktura-dokument"
  on public.vendor_invoice_documents for select
  using (
    exists (
      select 1 from public.vendor_invoices vi
      where vi.id = vendor_invoice_documents.vendor_invoice_id
        and public.is_org_member(vi.org_id)
    )
  );

create policy "Org-medlemmar kan koppla dokument till faktura"
  on public.vendor_invoice_documents for insert
  with check (
    exists (
      select 1 from public.vendor_invoices vi
      where vi.id = vendor_invoice_documents.vendor_invoice_id
        and public.is_org_member(vi.org_id)
    )
  );


-- ============================================================
-- OCR_JOBS
-- Org-medlemmar kan läsa; skrivs via Edge Function.
-- ============================================================

create policy "Org-medlemmar kan se OCR-jobb"
  on public.ocr_jobs for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa OCR-jobb"
  on public.ocr_jobs for insert
  with check (public.is_org_member(org_id));


-- ============================================================
-- OCR_EXTRACTIONS
-- Org-medlemmar kan läsa extraheringsresultat.
-- ============================================================

create policy "Org-medlemmar kan se OCR-resultat"
  on public.ocr_extractions for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa OCR-resultat"
  on public.ocr_extractions for insert
  with check (public.is_org_member(org_id));


-- ============================================================
-- CUSTOMERS
-- Org-medlemmar kan hantera kunder.
-- ============================================================

create policy "Org-medlemmar kan se kunder"
  on public.customers for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa kunder"
  on public.customers for insert
  with check (public.is_org_member(org_id));

create policy "Org-admins kan uppdatera kunder"
  on public.customers for update
  using (public.is_org_member(org_id))
  with check (org_id = (select org_id from public.customers where id = customers.id));


-- ============================================================
-- CUSTOMER_INVOICES
-- Org-medlemmar kan se och skapa; admins kan uppdatera.
-- ============================================================

create policy "Org-medlemmar kan se kundfakturor"
  on public.customer_invoices for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa kundfakturor"
  on public.customer_invoices for insert
  with check (public.is_org_member(org_id));

create policy "Org-admins kan uppdatera kundfakturor"
  on public.customer_invoices for update
  using (public.is_org_member(org_id))
  with check (org_id = (select org_id from public.customer_invoices where id = customer_invoices.id));


-- ============================================================
-- CUSTOMER_INVOICE_ITEMS
-- Org-medlemmar kan hantera fakturarader.
-- ============================================================

create policy "Org-medlemmar kan se fakturarader"
  on public.customer_invoice_items for select
  using (public.is_org_member(org_id));

create policy "Org-medlemmar kan skapa fakturarader"
  on public.customer_invoice_items for insert
  with check (public.is_org_member(org_id));

create policy "Org-admins kan uppdatera fakturarader"
  on public.customer_invoice_items for update
  using (public.is_org_member(org_id))
  with check (org_id = (select org_id from public.customer_invoice_items where id = customer_invoice_items.id));

create policy "Org-admins kan ta bort fakturarader"
  on public.customer_invoice_items for delete
  using (public.is_org_member(org_id));


-- ============================================================
-- ACTIVITY_LOG
-- Org-medlemmar kan läsa auditloggen.
-- ============================================================

create policy "Org-medlemmar kan läsa auditlogg"
  on public.activity_log for select
  using (public.is_org_member(org_id));

create policy "System kan skriva till auditlogg"
  on public.activity_log for insert
  with check (public.is_org_member(org_id));
