alter table public.profiles add column customer_deletion_started_at timestamptz;

alter table public.profiles add constraint profiles_customer_deletion_archive_check
  check (customer_deletion_started_at is null or customer_archived_at is not null);

create function public.admin_delete_archived_customer(p_customer_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.profiles%rowtype;
  documents jsonb;
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required.' using errcode = '42501';
  end if;

  select * into customer from public.profiles
    where id = p_customer_id for update;
  if not found then
    return jsonb_build_object('status', 'missing');
  end if;
  if customer.role <> 'customer' or customer.customer_archived_at is null then
    return jsonb_build_object('status', 'archive_required');
  end if;

  -- The archive check on booking inserts takes a lock on the same profile.
  if exists (select 1 from public.bookings where customer_id = p_customer_id) then
    return jsonb_build_object('status', 'booking_history');
  end if;

  if exists (select 1 from public.owners where profile_id = p_customer_id)
    or exists (select 1 from public.owner_staff where profile_id = p_customer_id)
    or exists (select 1 from public.owner_agents where profile_id = p_customer_id)
    or exists (select 1 from public.owner_applications where user_id = p_customer_id)
    or exists (select 1 from public.booking_refunds where customer_id = p_customer_id)
    or exists (select 1 from public.booking_messages where reported_by = p_customer_id)
    or exists (
    select 1 from storage.objects
    where owner_id = p_customer_id::text
      and not (bucket_id in ('customer-docs', 'customer-selfies') and starts_with(name, p_customer_id::text || '/'))
  ) then
    return jsonb_build_object('status', 'linked_records');
  end if;

  select jsonb_agg(to_jsonb(object)) into documents
  from (
    select bucket_id, name from storage.objects
    where bucket_id in ('customer-docs', 'customer-selfies')
      and starts_with(name, p_customer_id::text || '/')
    order by bucket_id, name
    limit 1000
  ) object;
  if documents is not null then
    if customer.customer_deletion_started_at is null then
      update public.profiles set customer_deletion_started_at = now() where id = p_customer_id;
    end if;
    return jsonb_build_object('status', 'remove_documents', 'documents', documents);
  end if;

  begin
    delete from public.customer_invites where auth_user_id = p_customer_id;
    delete from auth.users where id = p_customer_id;
  exception when foreign_key_violation then
    return jsonb_build_object('status', 'linked_records');
  end;

  perform public.audit_write('customer.deleted', 'customer', p_customer_id::text,
    null, 'Permanently deleted an archived customer account');
  return jsonb_build_object('status', 'deleted');
end;
$$;
revoke all on function public.admin_delete_archived_customer(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_archived_customer(uuid) to authenticated;

create or replace function public.set_customer_archived(p_customer_id uuid, p_archived boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.profiles%rowtype;
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required.' using errcode = '42501';
  end if;
  if p_archived is null then raise exception 'Choose whether to archive or restore the customer.'; end if;

  select * into customer from public.profiles where id = p_customer_id and role = 'customer' for update;
  if not found then raise exception 'Customer profile not found.'; end if;
  if not p_archived and customer.customer_deletion_started_at is not null then
    raise exception 'Permanent deletion is in progress for this customer.';
  end if;

  if p_archived and customer.customer_archived_at is null then
    update public.profiles set customer_archived_at = now(), customer_archived_by = auth.uid()
    where id = p_customer_id;
  elsif not p_archived and customer.customer_archived_at is not null then
    update public.profiles set customer_archived_at = null, customer_archived_by = null
    where id = p_customer_id;
  end if;
end;
$$;

create or replace function public.authorize_customer_document_upload(p_customer uuid, p_kind text, p_policy text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('license', 'id', 'selfie')
     or p_policy is distinct from '2026-11-25'
     or not exists (
       select 1 from public.profiles where id = p_customer and role = 'customer'
         and customer_deletion_started_at is null for share
     ) then
    raise exception 'DOCUMENT_UPLOAD_NOT_AUTHORIZED';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('customer-document-upload:' || p_customer::text, 0));
  if (select count(*) from public.audit_log
      where entity_type = 'customer' and entity_id = p_customer::text
        and action = 'document.upload_consent' and created_at > now() - interval '1 hour') >= 10 then
    return false;
  end if;

  insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id, summary, metadata)
  values (p_customer, 'customer', 'document.upload_consent', 'customer', p_customer::text,
    'Accepted the privacy policy for a document upload', jsonb_build_object('kind', p_kind, 'policy_version', p_policy));
  return true;
end;
$$;
