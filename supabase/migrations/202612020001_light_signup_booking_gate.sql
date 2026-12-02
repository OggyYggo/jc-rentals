-- Keep the existing booking validation while removing customer document approval
-- as a prerequisite. Existing profile verification and document data is untouched.
drop policy if exists "Customers can create own booking requests" on public.bookings;
create policy "Customers can create own booking requests" on public.bookings
  for insert to authenticated with check (
    customer_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'customer' and nullif(trim(p.phone), '') is not null)
    and status = 'awaiting_payment'
    and start_date >= (now() at time zone 'Asia/Manila')::date
    and end_date >= start_date
    and (
      (mode = 'with_driver'
        and nullif(trim(pickup_location), '') is not null
        and pickup_time is not null
        and nullif(trim(itinerary_notes), '') is not null)
      or (mode = 'self_drive' and pickup_time is null)
    )
  );

grant insert (car_id, customer_id, mode, start_date, end_date, pickup_time, pickup_location, itinerary_notes)
  on public.bookings to authenticated;

-- The authoritative booking RPC had an additional verification check beyond RLS.
create or replace function public.create_policy_accepted_booking(
  p_customer_id uuid,p_car_id uuid,p_mode public.rental_mode,p_start date,p_end date,
  p_pickup_time time,p_pickup_location text,p_itinerary text,p_version text,
  p_ref_owner_id uuid,p_ref_car_id uuid,p_ref_src text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  booking_id uuid;
  previous_subject text := current_setting('request.jwt.claim.sub',true);
  previous_claims text := current_setting('request.jwt.claims',true);
begin
  perform 1 from public.settings where key='bookings_paused' for share;
  if public.bookings_are_paused() then raise exception 'BOOKINGS_PAUSED'; end if;
  if p_version is distinct from '2026-11-21' then raise exception 'BOOKING_POLICY_REQUIRED'; end if;
  if p_start is null or p_end is null or p_start < (now() at time zone 'Asia/Manila')::date
    or p_end<=p_start or p_mode is null then raise exception 'Invalid booking dates.'; end if;
  if (p_mode='with_driver' and (p_pickup_time is null or nullif(btrim(p_pickup_location),'') is null
      or nullif(btrim(p_itinerary),'') is null)) or (p_mode='self_drive' and p_pickup_time is not null)
  then raise exception 'Invalid pickup details.'; end if;
  perform 1 from public.profiles where id=p_customer_id and role='customer'
    and nullif(btrim(phone),'') is not null for share;
  if not found then raise exception 'CUSTOMER_CONTACT_REQUIRED'; end if;
  perform set_config('request.jwt.claim.sub',p_customer_id::text,true);
  perform set_config('request.jwt.claims',(coalesce(nullif(previous_claims,'')::jsonb,'{}') || jsonb_build_object('sub',p_customer_id))::text,true);
  insert into public.bookings (customer_id,car_id,mode,start_date,end_date,pickup_time,pickup_location,itinerary_notes,
    cancellation_policy_version,cancellation_policy_accepted_at,ref_owner_id,ref_car_id,ref_src)
  values (p_customer_id,p_car_id,p_mode,p_start,p_end,p_pickup_time,p_pickup_location,p_itinerary,
    p_version,clock_timestamp(),p_ref_owner_id,p_ref_car_id,p_ref_src)
  returning id into booking_id;
  perform set_config('request.jwt.claim.sub',coalesce(previous_subject,''),true);
  perform set_config('request.jwt.claims',coalesce(previous_claims,''),true);
  return booking_id;
end;
$$;

drop trigger if exists enforce_license_class_for_booking on public.bookings;

create or replace function public.create_customer_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id,full_name,phone)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name',''),
    nullif(new.raw_user_meta_data->>'phone',''))
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Customer documents remain available for existing records, but no longer gate pickup.
create or replace function public.pickup_docs_required(p_booking public.bookings)
returns boolean language sql stable security definer set search_path = '' as $$
  select false
$$;

create or replace function public.confirm_handover_pickup(
  p_booking uuid,p_token text,p_id_checked boolean,p_balance_received boolean,
  p_balance_method text,p_override_reason text,p_code text,p_owner uuid
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings%rowtype;
  p public.booking_pickup_passes%rowtype;
  admin boolean := public.is_admin();
  reason text := btrim(coalesce(p_override_reason,''));
  day date := (clock_timestamp() at time zone 'Asia/Manila')::date;
  outside_window boolean;
  balance_due numeric;
  override_required boolean;
  staff uuid;
begin
  if p_owner is not null then staff := public.lock_staff_handover(p_owner); end if;
  select * into b from public.bookings where id=p_booking
    and (case when p_owner is not null then owner_id=p_owner else public.pickup_actor_allowed(owner_id) end) for update;
  if not found then raise exception 'PASS_NOT_VALID'; end if;
  select * into p from public.booking_pickup_passes where booking_id=b.id and owner_id=b.owner_id for update;
  if not found or not coalesce(
    (p_token is not null and p_code is null and p.token=p_token)
    or (p_token is null and p_code is not null and p.backup_code=p_code and not admin
      and exists(select 1 from public.pickup_scan_attempts where owner_profile_id=auth.uid()
        and pass_id=p.id and ok and created_at>=greatest(p.created_at,now()-interval '10 minutes'))),false)
    then raise exception 'PASS_NOT_VALID'; end if;
  if p.status='used' then raise exception 'ALREADY_USED'; end if;
  if p.status<>'active' or b.status<>'confirmed' or not public.pickup_reservation_verified(b) then raise exception 'PASS_NOT_VALID'; end if;
  if b.mode='self_drive' and p_id_checked is distinct from true then raise exception 'ID_CHECK_REQUIRED'; end if;
  select not (day between valid_from and valid_until) into outside_window from public.pickup_window(b);
  if staff is not null and outside_window then raise exception 'NOT_TODAY'; end if;
  if staff is not null and reason<>'' then raise exception 'STAFF_OVERRIDE_FORBIDDEN'; end if;
  override_required := outside_window or admin;
  if override_required and char_length(reason) not between 5 and 200 then
    if outside_window then raise exception 'NOT_TODAY'; end if;
    raise exception 'OVERRIDE_REASON_REQUIRED';
  end if;
  balance_due := case when b.payment='paid' then 0 else b.balance_at_pickup end;
  if balance_due>0 and (p_balance_received is distinct from true or p_balance_method is null
    or p_balance_method not in ('cash','gcash','bank_transfer','other')) then raise exception 'BALANCE_REQUIRED'; end if;
  if b.payment<>'paid' then perform public.record_pickup_balance(b,case when balance_due>0 then p_balance_method else 'cash' end); end if;
  if override_required then
    perform public.log_pickup_event(b.id,'override',jsonb_build_object('reason',public.pickup_safe_note(reason)));
    perform public.admin_alert('pickup.override','Pickup override recorded','Review the pickup in booking activity.','/admin/bookings','pickup-override:'||b.id);
  end if;
  perform public.log_pickup_event(b.id,'pickup_confirmed',jsonb_build_object(
    'method',case when balance_due>0 then p_balance_method end,'balance_amount',balance_due,
    'id_checked',b.mode='self_drive','override',override_required) || public.handover_event_detail(b.owner_id,staff));
  update public.bookings set status='picked_up' where id=b.id;
  perform public.notify_staff_handover(b,staff,false);
  perform public.notify(b.customer_id,'pickup_confirmed','Pickup confirmed','Pickup confirmed. Enjoy your ride and drive safely.',
    '/account/bookings',b.id,'{in_app,push}',true,'pickup-confirmed:'||b.id);
end;
$$;
