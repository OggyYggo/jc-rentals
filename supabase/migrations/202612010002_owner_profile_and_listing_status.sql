-- The contact RPC is the only owner-facing write path for the protected phone column.
create function public.owner_update_contact(p_full_name text, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  owner_row public.owners%rowtype;
  previous_name text;
  clean_name text := regexp_replace(coalesce(p_full_name, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  clean_phone text := regexp_replace(coalesce(p_phone, ''), '[[:space:]()-]', '', 'g');
begin
  if clean_phone ~ '^09[0-9]{9}$' then clean_phone := '+63' || substr(clean_phone, 2); end if;
  if char_length(clean_name) not between 1 and 80 or clean_phone !~ '^\+639[0-9]{9}$' then
    raise exception 'Enter a name and a Philippine mobile number.';
  end if;

  select full_name into previous_name from public.profiles where id = caller and role = 'owner' for update;
  if not found then raise exception 'Owner access required.'; end if;
  select * into owner_row from public.owners where profile_id = caller for update;
  if not found then raise exception 'Owner business required.'; end if;
  if previous_name is not distinct from clean_name and owner_row.contact_phone is not distinct from clean_phone then return; end if;

  update public.profiles set full_name = clean_name where id = caller;
  perform set_config('app.owner_contact_update', 'on', true);
  update public.owners set contact_phone = clean_phone where id = owner_row.id;
  perform set_config('app.owner_contact_update', 'off', true);

  perform public.audit_write('owner.contact_updated', 'owner', owner_row.id::text,
    public.audit_safe_note(owner_row.business_name), 'Owner updated contact details',
    jsonb_strip_nulls(jsonb_build_object(
      'full_name', case when previous_name is distinct from clean_name then jsonb_build_object('to', 'Updated') end,
      'contact_phone', case when owner_row.contact_phone is distinct from clean_phone then jsonb_build_object('to', 'Updated') end
    )));
end;
$$;

revoke all on function public.owner_update_contact(text, text) from public, anon, authenticated, service_role;
grant execute on function public.owner_update_contact(text, text) to authenticated;

create or replace function public.reset_owner_payment_qr_verification()
returns trigger language plpgsql set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 and (new.payment_method_label is distinct from old.payment_method_label
    or new.payment_account_name is distinct from old.payment_account_name
    or new.payment_qr_path is distinct from old.payment_qr_path) then
    new.payment_qr_verified := false;
  end if;
  if not public.is_admin() and auth.uid() = old.profile_id then
    if new.business_name is distinct from old.business_name
      or (new.contact_phone is distinct from old.contact_phone and not (
        current_setting('app.owner_contact_update', true) is not distinct from 'on'
        and current_user = (select pg_get_userbyid(proowner) from pg_proc
          where oid = 'public.owner_update_contact(text,text)'::regprocedure)
      ))
      or (new.commission_rate is distinct from old.commission_rate and current_setting('app.plan_sync', true) is distinct from 'on')
      or new.is_active is distinct from old.is_active or new.fee_mode is distinct from old.fee_mode
      or new.deposit_percent is distinct from old.deposit_percent
      or (pg_trigger_depth() = 1 and new.payment_qr_verified is distinct from old.payment_qr_verified) then
      raise exception 'Only administrators can change business access, fees, deposit percent, and QR verification.';
    end if;
  end if;
  return new;
end;
$$;

-- Return information only for the signed-in owner, including archived owners.
create function public.owner_profile_summary()
returns table (business_name text, contact_phone text, fee_mode text, plan_name text,
  available numeric, qr_status text, has_password boolean, has_business boolean)
language sql stable security definer set search_path = '' as $$
  select o.business_name, o.contact_phone, o.fee_mode, plan.name,
    case when o.fee_mode = 'credits' then (select s.available from public.calculate_owner_credit_state(o.id) s) end,
    case
      when exists (select 1 from public.owner_payment_options q where q.owner_id = o.id and q.is_active and q.verified)
        or (o.payment_qr_verified and not exists (select 1 from public.owner_payment_options q where q.owner_id = o.id)) then 'verified'
      when exists (select 1 from public.owner_payment_options q where q.owner_id = o.id and q.is_active and q.rejection_reason is null)
        or (o.payment_qr_path is not null and not exists (select 1 from public.owner_payment_options q where q.owner_id = o.id)) then 'review'
      else 'missing'
    end,
    coalesce(u.encrypted_password, '') <> '', o.id is not null
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.owners o on o.profile_id = p.id
  left join lateral public.owner_effective_plan(o.id) effective on o.id is not null
  left join public.plans plan on plan.code = effective.plan_code
  where p.id = auth.uid() and p.role = 'owner'
$$;

create function public.owner_listing_status()
returns table (can_accept boolean, reason text, available numeric, minimum numeric)
language sql stable security definer set search_path = '' as $$
  select eligibility.allowed,
    case
      when eligibility.allowed then null
      when not o.is_active or o.archived_at is not null then 'inactive'
      when not (
        exists (select 1 from public.owner_payment_options q where q.owner_id = o.id and q.is_active and q.verified)
        or (o.payment_qr_verified and not exists (select 1 from public.owner_payment_options q where q.owner_id = o.id))
      ) then 'qr'
      when o.fee_mode = 'credits' and credit.available < threshold.minimum then 'credits'
      when o.fee_mode = 'invoice' and exists (select 1 from public.commission_invoices i where i.owner_id = o.id
        and i.status = 'unpaid' and i.due_date < (now() at time zone 'Asia/Manila')::date) then 'invoice'
      else 'unknown'
    end,
    credit.available, threshold.minimum
  from public.owners o
  cross join lateral (select public.owner_can_accept(o.id) as allowed) eligibility
  left join lateral public.calculate_owner_credit_state(o.id) credit on o.fee_mode = 'credits'
  cross join lateral (select coalesce((select (value #>> '{}')::numeric from public.settings where key = 'min_credit_to_list'), 500) as minimum) threshold
  where o.profile_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = o.profile_id and p.role = 'owner')
$$;

revoke all on function public.owner_profile_summary(), public.owner_listing_status() from public, anon, authenticated, service_role;
grant execute on function public.owner_profile_summary(), public.owner_listing_status() to authenticated;
