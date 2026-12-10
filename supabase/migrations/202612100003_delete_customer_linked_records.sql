-- Keep shared business records when the customer is only their historical actor.
alter table public.owner_staff alter column invited_by drop not null;
alter table public.payment_disputes alter column opened_by drop not null;

create table private.customer_deletion_files (
  customer_id uuid not null,
  bucket_id text not null,
  name text not null,
  last_attempt_at timestamptz,
  primary key (customer_id, bucket_id, name)
);
revoke all on private.customer_deletion_files from public, anon, authenticated;

create function public.admin_purge_archived_customer(p_customer_id uuid, p_confirmation text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  customer public.profiles%rowtype;
  booking_ids uuid[];
  invite_ids uuid[];
  application_ids uuid[];
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required.' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'DELETE' then return 'confirmation_required'; end if;

  perform 1 from auth.users where id = p_customer_id for update;
  select * into customer from public.profiles where id = p_customer_id for update;
  if not found then return 'missing'; end if;
  if customer.role <> 'customer' or customer.customer_archived_at is null then
    return 'archive_required';
  end if;
  if exists (select 1 from public.owners where profile_id = p_customer_id) then
    return 'owner_workspace';
  end if;

  select array(select id from public.bookings where customer_id = p_customer_id order by id for update) into booking_ids;
  select array(select id from public.customer_invites where auth_user_id = p_customer_id order by id for update) into invite_ids;
  select array(select id from public.owner_applications where user_id = p_customer_id order by id for update) into application_ids;

  -- Keep files used by a different booking or an owner's active or historical QR.
  -- Queue physical deletion in the same transaction as the database changes.
  insert into private.customer_deletion_files(customer_id, bucket_id, name)
  select p_customer_id, object.bucket_id, object.name
  from storage.objects object
  where (object.bucket_id in ('customer-docs', 'customer-selfies')
      and starts_with(object.name, p_customer_id::text || '/'))
    or (object.bucket_id = 'payment-proofs' and (
      starts_with(object.name, p_customer_id::text || '/') or split_part(object.name, '/', 2) = any(booking_ids::text[]))
      and not exists (select 1 from public.payments payment
        where payment.proof_path = object.name and not (payment.booking_id = any(booking_ids))))
    or (object.bucket_id = 'refund-proofs' and split_part(object.name, '/', 2) = any(booking_ids::text[])
      and not exists (select 1 from public.booking_refunds refund
        where refund.refund_proof_path = object.name and not (refund.booking_id = any(booking_ids))))
    or (object.bucket_id = 'owner-applications' and exists (
      select 1 from public.owner_applications application where application.id = any(application_ids)
        and starts_with(object.name, application.id::text || '/'))
      and not exists (select 1 from public.owner_payment_options option
        where option.qr_bucket = object.bucket_id and option.qr_path = object.name)
      and not exists (select 1 from public.owners where payment_qr_path = object.name));

  delete from public.payment_receipts where booking_id = any(booking_ids)
    or payment_id in (select id from public.payments where booking_id = any(booking_ids));
  update public.owner_credit_ledger set booking_id = null where booking_id = any(booking_ids);
  delete from public.bookings where id = any(booking_ids);
  update public.booking_refunds refund set customer_id = booking.customer_id
    from public.bookings booking where refund.booking_id = booking.id and refund.customer_id = p_customer_id;
  delete from public.customer_invite_attempts where invite_id = any(invite_ids);
  delete from public.customer_invites where id = any(invite_ids);
  delete from public.owner_applications where id = any(application_ids);

  -- Remove access; preserve agent rows used by another customer's booking.
  delete from public.owner_staff where profile_id = p_customer_id;
  update public.owner_staff set invited_by = null where invited_by = p_customer_id;
  update public.owner_agents set profile_id = null, status = 'removed',
    removed_at = coalesce(removed_at, now()), invite_token_hash = null, invite_expires_at = null
    where profile_id = p_customer_id;

  update public.booking_messages set reported_by = null where reported_by = p_customer_id;
  update public.booking_pickup_events set actor_id = null where actor_id = p_customer_id;
  update public.booking_pickup_passes set used_by = null where used_by = p_customer_id;
  update public.bookings set agent_paid_by = null where agent_paid_by = p_customer_id;
  update public.payments set recorded_by = case when recorded_by = p_customer_id then null else recorded_by end,
    verified_by = case when verified_by = p_customer_id then null else verified_by end
    where p_customer_id in (recorded_by, verified_by);
  update public.payment_disputes set opened_by = case when opened_by = p_customer_id then null else opened_by end,
    resolved_by = case when resolved_by = p_customer_id then null else resolved_by end
    where p_customer_id in (opened_by, resolved_by);
  update public.owner_credit_ledger set created_by = case when created_by = p_customer_id then null else created_by end,
    reviewed_by = case when reviewed_by = p_customer_id then null else reviewed_by end
    where p_customer_id in (created_by, reviewed_by);
  update public.owner_payment_options set verified_by = null where verified_by = p_customer_id;
  update public.owner_applications set reviewed_by = case when reviewed_by = p_customer_id then null else reviewed_by end,
    selfie_reviewed_by = case when selfie_reviewed_by = p_customer_id then null else selfie_reviewed_by end
    where p_customer_id in (reviewed_by, selfie_reviewed_by);
  update public.owner_plans set updated_by = null where updated_by = p_customer_id;
  update public.plan_payments set reviewed_by = null where reviewed_by = p_customer_id;
  update public.owner_plan_events set actor = null where actor = p_customer_id;
  update public.settings set updated_by = null where updated_by = p_customer_id;

  delete from auth.users where id = p_customer_id;
  perform public.audit_write('customer.deleted', 'customer', p_customer_id::text,
    null, 'Permanently deleted an archived customer and their linked records');
  return 'deleted';
end;
$$;
revoke all on function public.admin_purge_archived_customer(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_purge_archived_customer(uuid, text) to authenticated;

create function public.read_customer_deletion_files(p_customer_id uuid default null)
returns table (customer_id uuid, bucket_id text, name text)
language sql security definer set search_path = ''
as $$
  select file.customer_id, file.bucket_id, file.name
  from private.customer_deletion_files file
  where p_customer_id is null or file.customer_id = p_customer_id
  order by file.last_attempt_at nulls first, file.customer_id, file.bucket_id, file.name
  limit 200;
$$;

create function public.finish_customer_deletion_files(p_files jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.customer_deletion_files queued
  using jsonb_to_recordset(p_files) as attempted(customer_id uuid, bucket_id text, name text)
  where (queued.customer_id, queued.bucket_id, queued.name) = (attempted.customer_id, attempted.bucket_id, attempted.name)
    and not exists (select 1 from storage.objects object
      where object.bucket_id = queued.bucket_id and object.name = queued.name);

  update private.customer_deletion_files queued set last_attempt_at = now()
  from jsonb_to_recordset(p_files) as attempted(customer_id uuid, bucket_id text, name text)
  where (queued.customer_id, queued.bucket_id, queued.name) = (attempted.customer_id, attempted.bucket_id, attempted.name);

  return not exists (
    select 1 from private.customer_deletion_files queued
    where queued.customer_id in (select customer_id from jsonb_to_recordset(p_files) as attempted(customer_id uuid))
  );
end;
$$;

revoke all on function public.read_customer_deletion_files(uuid), public.finish_customer_deletion_files(jsonb)
  from public, anon, authenticated;
grant execute on function public.read_customer_deletion_files(uuid), public.finish_customer_deletion_files(jsonb) to service_role;
