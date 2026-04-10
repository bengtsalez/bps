-- MVP: ingen bokföring.
-- Migration F: Triggers för updated_at och enkel auditlogg

-- ============================================================
-- Funktion: uppdatera updated_at automatiskt
-- ============================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at is 'Sätter updated_at till nuvarande tid vid UPDATE.';


-- ============================================================
-- updated_at-triggers för alla tabeller med den kolumnen
-- ============================================================

create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create trigger trg_time_entries_updated_at
  before update on public.time_entries
  for each row execute function public.set_updated_at();

create trigger trg_vendor_invoices_updated_at
  before update on public.vendor_invoices
  for each row execute function public.set_updated_at();

create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

create trigger trg_customer_invoices_updated_at
  before update on public.customer_invoices
  for each row execute function public.set_updated_at();


-- ============================================================
-- Auditlogg-trigger: leverantörsfakturor
-- Skriver till activity_log vid statusändringar
-- ============================================================

create or replace function public.audit_vendor_invoice_status()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Logga vid statusändring (MVP: enkelt)
  if new.status <> old.status then
    insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
    values (
      new.org_id,
      coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid),
      'vendor_invoice',
      new.id,
      'status_changed_to_' || new.status::text,
      jsonb_build_object('old_status', old.status, 'new_status', new.status)
    );
  end if;
  return new;
end;
$$;

create trigger trg_vendor_invoice_audit
  after update of status on public.vendor_invoices
  for each row execute function public.audit_vendor_invoice_status();


-- ============================================================
-- Auditlogg-trigger: kundfakturor
-- ============================================================

create or replace function public.audit_customer_invoice_status()
returns trigger
language plpgsql
security definer
as $$
begin
  if new.status <> old.status then
    insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
    values (
      new.org_id,
      coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid),
      'customer_invoice',
      new.id,
      'status_changed_to_' || new.status::text,
      jsonb_build_object('old_status', old.status, 'new_status', new.status)
    );
  end if;
  return new;
end;
$$;

create trigger trg_customer_invoice_audit
  after update of status on public.customer_invoices
  for each row execute function public.audit_customer_invoice_status();


-- ============================================================
-- Trigger: skapa profil automatiskt vid ny användare
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger trg_create_profile_on_signup
  after insert on auth.users
  for each row execute function public.handle_new_user();
