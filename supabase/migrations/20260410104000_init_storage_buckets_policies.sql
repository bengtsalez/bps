-- MVP: ingen bokföring.
-- Migration E: Supabase Storage – buckets och policies
--
-- OBS (Supabase cloud): storage-schemat är skyddat – hjälpfunktionen
-- läggs i public-schemat istället för storage-schemat.
--
-- Sökvägskonvention:
--   project-documents:  {org_id}/projects/{project_id}/{filnamn}
--   vendor-invoices:    {org_id}/vendor-invoices/{vendor_invoice_id}/{filnamn}
--   customer-invoices:  {org_id}/customer-invoices/{customer_invoice_id}/invoice.pdf

-- ============================================================
-- Skapa privata Storage-buckets
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-documents',
  'project-documents',
  false,
  52428800,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/tiff',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vendor-invoices',
  'vendor-invoices',
  false,
  20971520,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/tiff']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'customer-invoices',
  'customer-invoices',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do nothing;


-- ============================================================
-- Hjälpfunktion i PUBLIC-schemat (ej storage – saknar rättigheter i cloud)
-- Extraherar org_id ur sökvägen: {org_id}/...
-- ============================================================

create or replace function public.storage_path_org_id(p_name text)
returns uuid
language sql
immutable
as $$
  select (split_part(p_name, '/', 1))::uuid;
$$;


-- ============================================================
-- RLS-policies på storage.objects
-- ============================================================

-- ---------- project-documents ----------

create policy "Org-medlemmar kan ladda upp projektdokument"
  on storage.objects for insert
  with check (
    bucket_id = 'project-documents'
    and public.is_org_member(public.storage_path_org_id(name))
  );

create policy "Org-medlemmar kan läsa projektdokument"
  on storage.objects for select
  using (
    bucket_id = 'project-documents'
    and public.is_org_member(public.storage_path_org_id(name))
  );

create policy "Org-admins kan ta bort projektdokument"
  on storage.objects for delete
  using (
    bucket_id = 'project-documents'
    and public.is_org_admin(public.storage_path_org_id(name))
  );


-- ---------- vendor-invoices ----------

create policy "Org-medlemmar kan ladda upp leverantörsfakturor"
  on storage.objects for insert
  with check (
    bucket_id = 'vendor-invoices'
    and public.is_org_member(public.storage_path_org_id(name))
  );

create policy "Org-medlemmar kan läsa leverantörsfakturor"
  on storage.objects for select
  using (
    bucket_id = 'vendor-invoices'
    and public.is_org_member(public.storage_path_org_id(name))
  );

create policy "Org-admins kan ta bort leverantörsfakturor"
  on storage.objects for delete
  using (
    bucket_id = 'vendor-invoices'
    and public.is_org_admin(public.storage_path_org_id(name))
  );


-- ---------- customer-invoices ----------

create policy "Org-medlemmar kan ladda upp kundfakturor"
  on storage.objects for insert
  with check (
    bucket_id = 'customer-invoices'
    and public.is_org_member(public.storage_path_org_id(name))
  );

create policy "Org-medlemmar kan läsa kundfakturor"
  on storage.objects for select
  using (
    bucket_id = 'customer-invoices'
    and public.is_org_member(public.storage_path_org_id(name))
  );

create policy "Org-admins kan ta bort kundfakturor"
  on storage.objects for delete
  using (
    bucket_id = 'customer-invoices'
    and public.is_org_admin(public.storage_path_org_id(name))
  );
