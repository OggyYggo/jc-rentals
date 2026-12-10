create table private.owner_deletion_jobs (
  owner_id uuid primary key,
  profile_id uuid,
  created_at timestamptz not null default now(),
  last_attempt_at timestamptz
);

create table private.owner_deletion_files (
  owner_id uuid not null references private.owner_deletion_jobs(owner_id) on delete cascade,
  bucket_id text not null,
  name text not null,
  primary key (owner_id, bucket_id, name)
);

revoke all on private.owner_deletion_jobs, private.owner_deletion_files from public, anon, authenticated;

create function public.admin_delete_archived_owner(p_owner_id uuid, p_confirmation text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  owner_row public.owners%rowtype;
  car_ids uuid[];
  booking_ids uuid[];
  agent_ids uuid[];
  demoted_profile uuid;
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required.' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'DELETE' then return 'confirmation_required'; end if;

  select * into owner_row from public.owners where id = p_owner_id for update;
  if not found then
    return case when exists (select 1 from private.owner_deletion_jobs where owner_id = p_owner_id)
      then 'queued' else 'missing' end;
  end if;
  if owner_row.archived_at is null then return 'archive_required'; end if;

  -- Lock parent rows before taking the snapshot so concurrent inserts cannot extend it.
  select array(select id from public.cars where owner_id = p_owner_id order by id for update) into car_ids;
  select array(select id from public.bookings
    where owner_id = p_owner_id or (owner_id is null and car_id = any(car_ids))
    order by id for update) into booking_ids;
  select array(select id from public.owner_agents where owner_id = p_owner_id order by id for update) into agent_ids;
  if exists (select 1 from public.bookings where not (id = any(booking_ids))
      and (car_id = any(car_ids) or agent_id = any(agent_ids)))
    or exists (select 1 from public.payments where (owner_id = p_owner_id) <> (booking_id = any(booking_ids)))
    or exists (select 1 from public.booking_refunds where (owner_id = p_owner_id) <> (booking_id = any(booking_ids)))
    or exists (select 1 from public.booking_pickup_passes where (owner_id = p_owner_id) <> (booking_id = any(booking_ids)))
  then
    return 'shared_workspace_records';
  end if;

  -- Strip owner access in the same transaction. The cleanup job can remove the
  -- login after checking whether it still has independent customer or staff use.
  update public.profiles set role = 'customer'
    where id = owner_row.profile_id and role = 'owner' returning id into demoted_profile;
  insert into private.owner_deletion_jobs(owner_id, profile_id) values (p_owner_id, demoted_profile);

  insert into private.owner_deletion_files(owner_id, bucket_id, name)
    select p_owner_id, object.bucket_id, object.name
    from storage.objects object
    where (object.bucket_id in ('owner-qr', 'topup-proofs')
        and starts_with(object.name, p_owner_id::text || '/'))
      or (object.bucket_id = 'owner-plan-proofs' and starts_with(object.name, owner_row.profile_id::text || '/'))
      or (object.bucket_id = 'car-photos' and exists (
        select 1 from public.cars car where car.id = any(car_ids)
          and split_part(object.name, '/', 2) = car.id::text))
      or (object.bucket_id in ('payment-proofs', 'refund-proofs') and exists (
        select 1 from public.bookings booking where booking.id = any(booking_ids)
          and split_part(object.name, '/', 2) = booking.id::text));

  delete from public.payment_receipts where booking_id = any(booking_ids)
    or payment_id in (select id from public.payments where booking_id = any(booking_ids));
  delete from public.gateway_topups where owner_id = p_owner_id;
  delete from public.owner_credit_ledger where owner_id = p_owner_id;
  update public.owner_credit_ledger set booking_id = null where booking_id = any(booking_ids);
  delete from public.bookings where id = any(booking_ids);
  delete from public.agent_markups where agent_id = any(agent_ids) or car_id = any(car_ids);
  delete from public.owner_agents where id = any(agent_ids);
  delete from public.owner_staff where owner_id = p_owner_id;
  delete from public.owners where id = p_owner_id;
  return 'queued';
end;
$$;

revoke all on function public.admin_delete_archived_owner(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_delete_archived_owner(uuid, text) to authenticated;

create function public.read_owner_deletion_jobs(p_owner_id uuid default null)
returns table (owner_id uuid, files jsonb)
language sql security definer set search_path = ''
as $$
  select job.owner_id, coalesce((
    select jsonb_agg(to_jsonb(file)) from (
      select queued.bucket_id, queued.name from private.owner_deletion_files queued
      join storage.objects object on object.bucket_id = queued.bucket_id and object.name = queued.name
      where queued.owner_id = job.owner_id order by queued.bucket_id, queued.name limit 200
    ) file
  ), '[]'::jsonb)
  from private.owner_deletion_jobs job
  where p_owner_id is null or job.owner_id = p_owner_id
  order by job.last_attempt_at nulls first, job.created_at
  limit 10;
$$;

create function public.finish_owner_deletion_job(p_owner_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  target_profile uuid;
begin
  select profile_id into target_profile from private.owner_deletion_jobs
    where owner_id = p_owner_id for update;
  if not found then return true; end if;

  if exists (
    select 1 from private.owner_deletion_files queued
    join storage.objects object on object.bucket_id = queued.bucket_id and object.name = queued.name
    where queued.owner_id = p_owner_id
  ) then
    update private.owner_deletion_jobs set last_attempt_at = now() where owner_id = p_owner_id;
    return false;
  end if;

  -- Preserve a profile that still serves another workspace or has customer history.
  perform 1 from auth.users where id = target_profile for update;
  perform 1 from public.profiles where id = target_profile and role = 'customer'
    and customer_archived_at is null and license_path is null and id_path is null for update;
  if found
    and not exists (select 1 from public.owners where profile_id = target_profile)
    and not exists (select 1 from public.bookings where customer_id = target_profile)
    and not exists (select 1 from public.customer_invites where auth_user_id = target_profile)
    and not exists (select 1 from public.customer_selfies where customer_id = target_profile)
    and not exists (select 1 from public.owner_staff where profile_id = target_profile)
    and not exists (select 1 from public.owner_agents where profile_id = target_profile)
    and not exists (select 1 from public.owner_applications where user_id = target_profile)
    and not exists (select 1 from public.booking_messages where sender_id = target_profile or reported_by = target_profile)
    and not exists (select 1 from public.review_reports where reporter_id = target_profile)
    and not exists (select 1 from storage.objects where owner_id = target_profile::text
      or (bucket_id in ('customer-docs', 'customer-selfies') and starts_with(name, target_profile::text || '/')))
  then
    begin
      delete from auth.users where id = target_profile;
    exception when foreign_key_violation then
      -- A shared reference outside the owner workspace still needs this identity.
      null;
    end;
  end if;

  delete from private.owner_deletion_jobs where owner_id = p_owner_id;
  return true;
end;
$$;

revoke all on function public.read_owner_deletion_jobs(uuid), public.finish_owner_deletion_job(uuid)
  from public, anon, authenticated;
grant execute on function public.read_owner_deletion_jobs(uuid), public.finish_owner_deletion_job(uuid) to service_role;
