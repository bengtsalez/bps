-- MVP: ingen bokföring.
-- Migration C: Hjälpfunktioner för RLS och RPC-anrop
-- Alla funktioner har svenska kommentarer och org-verifiering.

-- ============================================================
-- RLS-hjälpfunktioner
-- ============================================================

-- Kontrollera om inloggad användare är org-medlem
create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.memberships
    where org_id = p_org_id
      and user_id = auth.uid()
  );
$$;

comment on function public.is_org_member is 'Returnerar true om inloggad användare är medlem i angiven organisation.';


-- Kontrollera om inloggad användare är admin/owner i org
create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.memberships
    where org_id = p_org_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

comment on function public.is_org_admin is 'Returnerar true om inloggad användare är admin eller owner i angiven organisation.';


-- ============================================================
-- RPC: Projektetikett och löpnummer (atomärt)
-- ============================================================

create or replace function public.next_project_label(p_org_id uuid)
returns table(project_no int, project_label text)
language plpgsql
security definer
as $$
declare
  v_org_code  text;
  v_year      int;
  v_next_no   int;
  v_label     text;
begin
  -- Säkerhetskontroll: kräver org-medlemskap
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Hämta organisationskod
  select org_code into v_org_code
  from public.organizations
  where id = p_org_id;

  if v_org_code is null then
    raise exception 'Organisation hittades inte.';
  end if;

  -- Aktuellt år
  v_year := extract(year from now())::int;

  -- Lås och uppdatera räknaren atomärt (FOR UPDATE förhindrar race condition)
  insert into public.project_sequences (org_id, next_no)
  values (p_org_id, 1)
  on conflict (org_id) do nothing;

  select ps.next_no into v_next_no
  from public.project_sequences ps
  where ps.org_id = p_org_id
  for update;

  -- Räkna upp
  update public.project_sequences
  set next_no = next_no + 1
  where org_id = p_org_id;

  -- Bygg etikett, t.ex. ABC-2026-0001
  v_label := upper(v_org_code) || '-' || v_year::text || '-' || lpad(v_next_no::text, 4, '0');

  return query select v_next_no, v_label;
end;
$$;

comment on function public.next_project_label is 'Genererar nästa projektnummer och etikett för en organisation (atomärt).';


-- ============================================================
-- RPC: Skapa projekt
-- ============================================================

create or replace function public.create_project(
  p_org_id      uuid,
  p_name        text,
  p_customer_id uuid default null
)
returns public.projects
language plpgsql
security definer
as $$
declare
  v_project_no    int;
  v_project_label text;
  v_project       public.projects;
begin
  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Validera projektnamn
  if length(trim(p_name)) < 2 then
    raise exception 'Projektnamnet måste vara minst 2 tecken.';
  end if;

  -- Hämta nästa löpnummer och etikett
  select nl.project_no, nl.project_label
  into v_project_no, v_project_label
  from public.next_project_label(p_org_id) nl;

  -- Skapa projekt
  insert into public.projects (org_id, project_no, project_label, name, customer_id)
  values (p_org_id, v_project_no, v_project_label, trim(p_name), p_customer_id)
  returning * into v_project;

  -- Logga händelsen
  insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
  values (
    p_org_id,
    auth.uid(),
    'project',
    v_project.id,
    'project_created',
    jsonb_build_object('project_label', v_project_label, 'name', p_name)
  );

  return v_project;
end;
$$;

comment on function public.create_project is 'Skapar nytt projekt med automatisk etikett och löpnummer.';


-- ============================================================
-- RPC: Stämpla in (clock in)
-- ============================================================

create or replace function public.clock_in(
  p_org_id      uuid,
  p_project_id  uuid,
  p_note        text default null
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_user_id       uuid;
  v_entry_id      uuid;
  v_active_count  int;
begin
  v_user_id := auth.uid();

  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Kontrollera att användaren inte redan är instämplad i org
  select count(*) into v_active_count
  from public.time_entries
  where org_id = p_org_id
    and user_id = v_user_id
    and type = 'clock'
    and ended_at is null;

  if v_active_count > 0 then
    raise exception 'Du är redan instämplad. Stämpla ut först.';
  end if;

  -- Skapa tidpost
  insert into public.time_entries (org_id, project_id, user_id, type, started_at, minutes)
  values (p_org_id, p_project_id, v_user_id, 'clock', now(), 0)
  returning id into v_entry_id;

  -- Auditlogg
  insert into public.time_entry_events (org_id, time_entry_id, event, actor_user_id, payload)
  values (
    p_org_id,
    v_entry_id,
    'clock_in',
    v_user_id,
    jsonb_build_object('note', p_note, 'project_id', p_project_id)
  );

  return v_entry_id;
end;
$$;

comment on function public.clock_in is 'Stämplar in användaren på ett projekt (skapar aktiv tidpost).';


-- ============================================================
-- RPC: Stämpla ut (clock out)
-- ============================================================

create or replace function public.clock_out(
  p_org_id          uuid,
  p_time_entry_id   uuid,
  p_note            text default null
)
returns void
language plpgsql
security definer
as $$
declare
  v_user_id   uuid;
  v_started   timestamptz;
  v_minutes   int;
begin
  v_user_id := auth.uid();

  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Hämta starttid och verifiera ägarskap
  select started_at into v_started
  from public.time_entries
  where id = p_time_entry_id
    and org_id = p_org_id
    and user_id = v_user_id
    and type = 'clock'
    and ended_at is null;

  if v_started is null then
    raise exception 'Ingen aktiv instämpling hittades.';
  end if;

  -- Beräkna minuter (avrundat)
  v_minutes := round(extract(epoch from (now() - v_started)) / 60)::int;

  -- Stämpla ut
  update public.time_entries
  set ended_at   = now(),
      minutes    = v_minutes,
      note       = coalesce(p_note, note),
      updated_at = now()
  where id = p_time_entry_id;

  -- Auditlogg
  insert into public.time_entry_events (org_id, time_entry_id, event, actor_user_id, payload)
  values (
    p_org_id,
    p_time_entry_id,
    'clock_out',
    v_user_id,
    jsonb_build_object('minutes', v_minutes, 'note', p_note)
  );
end;
$$;

comment on function public.clock_out is 'Stämplar ut användaren och beräknar arbetad tid i minuter.';


-- ============================================================
-- RPC: Skapa manuell tidpost
-- ============================================================

create or replace function public.create_manual_time_entry(
  p_org_id      uuid,
  p_project_id  uuid,
  p_date        date,
  p_minutes     int,
  p_note        text default null
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_user_id   uuid;
  v_entry_id  uuid;
  v_started   timestamptz;
  v_ended     timestamptz;
begin
  v_user_id := auth.uid();

  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Validera minuter
  if p_minutes <= 0 then
    raise exception 'Antal minuter måste vara större än 0.';
  end if;

  v_started := p_date::timestamptz;
  v_ended   := v_started + (p_minutes || ' minutes')::interval;

  -- Skapa tidpost
  insert into public.time_entries (org_id, project_id, user_id, type, started_at, ended_at, minutes, note)
  values (p_org_id, p_project_id, v_user_id, 'manual', v_started, v_ended, p_minutes, p_note)
  returning id into v_entry_id;

  -- Auditlogg
  insert into public.time_entry_events (org_id, time_entry_id, event, actor_user_id, payload)
  values (
    p_org_id,
    v_entry_id,
    'create_manual',
    v_user_id,
    jsonb_build_object('minutes', p_minutes, 'date', p_date, 'note', p_note)
  );

  return v_entry_id;
end;
$$;

comment on function public.create_manual_time_entry is 'Skapar en manuell tidpost för ett projekt.';


-- ============================================================
-- RPC: Registrera dokumentmetadata (efter Storage-upload)
-- ============================================================

create or replace function public.register_document(
  p_org_id   uuid,
  p_bucket   text,
  p_path     text,
  p_mime     text,
  p_size     bigint,
  p_sha256   text default null
)
returns public.documents
language plpgsql
security definer
as $$
declare
  v_doc public.documents;
begin
  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  insert into public.documents (org_id, bucket, path, mime, size, sha256, uploaded_by)
  values (p_org_id, p_bucket, p_path, p_mime, p_size, p_sha256, auth.uid())
  returning * into v_doc;

  return v_doc;
end;
$$;

comment on function public.register_document is 'Registrerar metadata för en uppladdad fil i Storage.';


-- ============================================================
-- RPC: Skapa leverantörsfaktura från dokument
-- ============================================================

create or replace function public.create_vendor_invoice_from_document(
  p_org_id      uuid,
  p_document_id uuid,
  p_project_id  uuid default null
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_invoice_id uuid;
begin
  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Skapa leverantörsfaktura
  insert into public.vendor_invoices (org_id, project_id, status)
  values (p_org_id, p_project_id, 'new')
  returning id into v_invoice_id;

  -- Koppla originaldokumentet
  insert into public.vendor_invoice_documents (vendor_invoice_id, document_id, kind)
  values (v_invoice_id, p_document_id, 'original');

  -- Auditlogg
  insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
  values (
    p_org_id,
    auth.uid(),
    'vendor_invoice',
    v_invoice_id,
    'vendor_invoice_created',
    jsonb_build_object('document_id', p_document_id)
  );

  return v_invoice_id;
end;
$$;

comment on function public.create_vendor_invoice_from_document is 'Skapar en ny leverantörsfaktura kopplad till ett uppladdad dokument.';


-- ============================================================
-- RPC: Attestera leverantörsfaktura (utan bokföring)
-- ============================================================

create or replace function public.approve_vendor_invoice(
  p_org_id              uuid,
  p_vendor_invoice_id   uuid,
  p_project_id          uuid default null
)
returns void
language plpgsql
security definer
as $$
begin
  -- Kräver admin-roll
  if not public.is_org_admin(p_org_id) then
    raise exception 'Åtkomst nekad: du måste vara admin eller owner för att attestera fakturor.';
  end if;

  -- Uppdatera status
  update public.vendor_invoices
  set status     = 'approved',
      project_id = coalesce(p_project_id, project_id),
      updated_at = now()
  where id = p_vendor_invoice_id
    and org_id = p_org_id;

  if not found then
    raise exception 'Leverantörsfaktura hittades inte.';
  end if;

  -- Auditlogg (ingen bokföring)
  insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
  values (
    p_org_id,
    auth.uid(),
    'vendor_invoice',
    p_vendor_invoice_id,
    'vendor_invoice_approved',
    jsonb_build_object('project_id', p_project_id)
  );
end;
$$;

comment on function public.approve_vendor_invoice is 'Attesterar en leverantörsfaktura. Ingen bokföring sker.';


-- ============================================================
-- RPC: Avvisa leverantörsfaktura
-- ============================================================

create or replace function public.reject_vendor_invoice(
  p_org_id              uuid,
  p_vendor_invoice_id   uuid,
  p_reason              text default null
)
returns void
language plpgsql
security definer
as $$
begin
  -- Kräver admin-roll
  if not public.is_org_admin(p_org_id) then
    raise exception 'Åtkomst nekad: du måste vara admin eller owner för att avvisa fakturor.';
  end if;

  -- Uppdatera status
  update public.vendor_invoices
  set status     = 'rejected',
      updated_at = now()
  where id = p_vendor_invoice_id
    and org_id = p_org_id;

  if not found then
    raise exception 'Leverantörsfaktura hittades inte.';
  end if;

  -- Auditlogg
  insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
  values (
    p_org_id,
    auth.uid(),
    'vendor_invoice',
    p_vendor_invoice_id,
    'vendor_invoice_rejected',
    jsonb_build_object('reason', p_reason)
  );
end;
$$;

comment on function public.reject_vendor_invoice is 'Avvisar en leverantörsfaktura med valfri anledning.';


-- ============================================================
-- RPC: Skapa kundfakturadraft
-- ============================================================

create or replace function public.create_customer_invoice_draft(
  p_org_id      uuid,
  p_customer_id uuid,
  p_project_id  uuid default null
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_invoice_id    uuid;
  v_year          int;
  v_invoice_label text;
  v_count         int;
begin
  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  v_year := extract(year from now())::int;

  -- Enkel etikett baserat på antal befintliga fakturor
  select count(*) + 1 into v_count
  from public.customer_invoices
  where org_id = p_org_id
    and extract(year from created_at) = v_year;

  v_invoice_label := 'INV-' || v_year::text || '-' || lpad(v_count::text, 4, '0');

  -- Skapa utkast
  insert into public.customer_invoices (org_id, customer_id, project_id, invoice_label, status, issued_at)
  values (p_org_id, p_customer_id, p_project_id, v_invoice_label, 'draft', current_date)
  returning id into v_invoice_id;

  -- Auditlogg
  insert into public.activity_log (org_id, actor_user_id, entity, entity_id, action, data)
  values (
    p_org_id,
    auth.uid(),
    'customer_invoice',
    v_invoice_id,
    'customer_invoice_draft_created',
    jsonb_build_object('invoice_label', v_invoice_label, 'customer_id', p_customer_id)
  );

  return v_invoice_id;
end;
$$;

comment on function public.create_customer_invoice_draft is 'Skapar ett utkast till kundfaktura. Ingen bokföring.';


-- ============================================================
-- RPC: Beräkna kundfakturatotaler
-- ============================================================

create or replace function public.recalculate_customer_invoice_totals(
  p_org_id              uuid,
  p_customer_invoice_id uuid
)
returns void
language plpgsql
security definer
as $$
declare
  v_total_amount  numeric(12,2);
  v_vat_amount    numeric(12,2);
begin
  -- Säkerhetskontroll
  if not public.is_org_member(p_org_id) then
    raise exception 'Åtkomst nekad: du är inte medlem i denna organisation.';
  end if;

  -- Summera rader (exkl. moms)
  select
    coalesce(sum(qty * unit_price), 0),
    coalesce(sum(qty * unit_price * vat_rate / 100), 0)
  into v_total_amount, v_vat_amount
  from public.customer_invoice_items
  where customer_invoice_id = p_customer_invoice_id
    and org_id = p_org_id;

  -- Uppdatera faktura
  update public.customer_invoices
  set total_amount = v_total_amount,
      vat_amount   = v_vat_amount,
      updated_at   = now()
  where id = p_customer_invoice_id
    and org_id = p_org_id;
end;
$$;

comment on function public.recalculate_customer_invoice_totals is 'Räknar om total och moms på kundfaktura baserat på rader.';
