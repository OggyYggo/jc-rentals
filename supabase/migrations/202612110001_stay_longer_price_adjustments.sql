create table public.car_rate_tiers (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars(id) on delete cascade,
  mode public.rental_mode not null,
  min_days integer not null check (min_days between 2 and 365),
  daily_rate numeric(10,2) not null check (daily_rate > 0),
  created_at timestamptz not null default now(),
  constraint car_rate_tiers_rate_fk foreign key (car_id, mode)
    references public.car_rates(car_id, mode) on delete cascade,
  unique (car_id, mode, min_days)
);

alter table public.car_rate_tiers enable row level security;
revoke all on public.car_rate_tiers from public, anon, authenticated;
grant select on public.car_rate_tiers to anon, authenticated;

create policy "Anyone can read tiers for active cars" on public.car_rate_tiers
  for select to anon, authenticated using (
    exists (select 1 from public.cars c where c.id = car_id and c.is_active)
    or exists (select 1 from public.cars c join public.owners o on o.id = c.owner_id
      where c.id = car_id and o.profile_id = (select auth.uid()))
  );
create function public.lock_car_rate_tier_parent()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_car uuid := case when tg_op = 'DELETE' then old.car_id else new.car_id end;
  target_mode public.rental_mode := case when tg_op = 'DELETE' then old.mode else new.mode end;
  found_rate boolean;
begin
  if tg_op = 'UPDATE' and (new.car_id is distinct from old.car_id or new.mode is distinct from old.mode) then
    raise exception 'A discount cannot be moved to another vehicle or rental mode.';
  end if;
  select true into found_rate from public.car_rates r
    where r.car_id = target_car and r.mode = target_mode for update;
  if not coalesce(found_rate, false) then
    if tg_op = 'DELETE' then return old; end if;
    raise exception 'A normal price is required before adding discounts.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger lock_car_rate_tier_parent
  before insert or update or delete on public.car_rate_tiers
  for each row execute function public.lock_car_rate_tier_parent();

create function public.validate_car_rate_tiers()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_car uuid := case when tg_op = 'DELETE' then old.car_id else new.car_id end;
  target_mode public.rental_mode := case when tg_op = 'DELETE' then old.mode else new.mode end;
  normal_rate numeric(10,2);
  tier_count integer;
begin
  select r.daily_rate into normal_rate from public.car_rates r
    where r.car_id = target_car and r.mode = target_mode;
  if not found then
    if exists (select 1 from public.car_rate_tiers t where t.car_id = target_car and t.mode = target_mode) then
      raise exception 'A normal price is required before adding discounts.';
    end if;
    return null;
  end if;

  select count(*) into tier_count from public.car_rate_tiers t where t.car_id = target_car and t.mode = target_mode;
  if tier_count > 3 then raise exception 'You can add up to 3 discounts per rental mode.'; end if;
  if exists (select 1 from public.car_rate_tiers t where t.car_id = target_car and t.mode = target_mode and t.daily_rate >= normal_rate) then
    raise exception 'Each discount price must be lower than the normal price.';
  end if;
  if exists (
    select 1 from public.car_rate_tiers earlier
    join public.car_rate_tiers later on later.car_id = earlier.car_id and later.mode = earlier.mode
      and earlier.min_days < later.min_days
    where earlier.car_id = target_car and earlier.mode = target_mode and earlier.daily_rate <= later.daily_rate
  ) then raise exception 'Longer-rental prices must be lower than shorter-rental prices.'; end if;
  return null;
end;
$$;

create trigger validate_car_rate_tiers
  after insert or update or delete on public.car_rate_tiers
  for each row execute function public.validate_car_rate_tiers();

create function public.validate_car_rate_base_price()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.daily_rate is distinct from old.daily_rate and exists (
    select 1 from public.car_rate_tiers t
    where t.car_id = new.car_id and t.mode = new.mode and t.daily_rate >= new.daily_rate
  ) then
    raise exception 'Lower or remove discounts before lowering the normal price.';
  end if;
  return new;
end;
$$;

create trigger validate_car_rate_base_price
  before update of daily_rate on public.car_rates
  for each row execute function public.validate_car_rate_base_price();

create function public.owner_replace_car_rate_tiers(p_car uuid, p_mode public.rental_mode, p_tiers jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  normal_rate numeric(10,2);
  prior_tiers jsonb;
  next_tiers jsonb;
  tier_count integer;
begin
  if auth.uid() is null then raise exception 'Sign in to update rental discounts.'; end if;
  select r.daily_rate into normal_rate
  from public.car_rates r join public.cars c on c.id = r.car_id
  join public.owners o on o.id = c.owner_id
  where r.car_id = p_car and r.mode = p_mode
    and (o.profile_id = auth.uid() or public.is_admin())
  for update of r;
  if not found then raise exception 'Normal price unavailable.'; end if;
  if jsonb_typeof(p_tiers) is distinct from 'array' then raise exception 'Discount tiers must be a list.'; end if;

  select count(*) into tier_count from jsonb_to_recordset(p_tiers) as tier(min_days integer, daily_rate numeric);
  if tier_count > 3 then raise exception 'You can add up to 3 discounts per rental mode.'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_tiers) as tier(min_days integer, daily_rate numeric)
    where min_days is null or min_days not between 2 and 365 or daily_rate is null or daily_rate <= 0 or daily_rate >= normal_rate
  ) then raise exception 'Enter valid discount days and a price below the normal price.'; end if;
  if exists (
    select min_days from jsonb_to_recordset(p_tiers) as tier(min_days integer, daily_rate numeric)
    group by min_days having count(*) > 1
  ) then raise exception 'Discount day counts must be unique.'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_tiers) as earlier(min_days integer, daily_rate numeric)
    join jsonb_to_recordset(p_tiers) as later(min_days integer, daily_rate numeric) on earlier.min_days < later.min_days
    where earlier.daily_rate <= later.daily_rate
  ) then raise exception 'Longer-rental prices must be lower than shorter-rental prices.'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('min_days',t.min_days,'daily_rate',t.daily_rate) order by t.min_days), '[]'::jsonb)
    into prior_tiers from public.car_rate_tiers t where t.car_id = p_car and t.mode = p_mode;
  delete from public.car_rate_tiers where car_id = p_car and mode = p_mode;
  insert into public.car_rate_tiers(car_id,mode,min_days,daily_rate)
    select p_car,p_mode,t.min_days,t.daily_rate
    from jsonb_to_recordset(p_tiers) as t(min_days integer,daily_rate numeric);
  select coalesce(jsonb_agg(jsonb_build_object('min_days',t.min_days,'daily_rate',t.daily_rate) order by t.min_days), '[]'::jsonb)
    into next_tiers from public.car_rate_tiers t where t.car_id = p_car and t.mode = p_mode;
  if prior_tiers is distinct from next_tiers then
    perform public.audit_write('car_rate.tiers_updated','car_rate',p_car::text||':'||p_mode::text,null,
      'Stay-longer prices updated',jsonb_build_object('tiers',jsonb_build_object('from',prior_tiers,'to',next_tiers)),null,
      jsonb_build_object('car_id',p_car,'mode',p_mode));
  end if;
end;
$$;
revoke all on function public.owner_replace_car_rate_tiers(uuid,public.rental_mode,jsonb) from public, anon;
grant execute on function public.owner_replace_car_rate_tiers(uuid,public.rental_mode,jsonb) to authenticated;

alter table public.bookings
  add column list_daily_rate numeric(10,2),
  add column tier_min_days integer check (tier_min_days between 2 and 365),
  add column deposit_fraction numeric(4,3),
  add column price_adjusted_at timestamptz,
  add column price_adjusted_from_daily_rate numeric(10,2),
  add column price_adjusted_by uuid references public.profiles(id),
  add column price_adjust_reason text;

update public.bookings b
set list_daily_rate = greatest(0, b.daily_rate - coalesce(b.agent_markup_per_day, 0)),
    deposit_fraction = case when b.total_price > 0
      then greatest(0, least(1, round(b.amount_due_now / b.total_price, 3)))
      else 0.300 end;

alter table public.bookings
  alter column list_daily_rate set not null,
  alter column deposit_fraction set not null,
  add constraint bookings_deposit_fraction_valid check (deposit_fraction between 0 and 1),
  add constraint bookings_price_adjust_reason_length check (price_adjust_reason is null or char_length(price_adjust_reason) <= 120);

revoke update (daily_rate, total_price, commission_rate, commission_amount, owner_earnings,
  amount_due_now, balance_at_pickup, list_daily_rate, tier_min_days, deposit_fraction,
  price_adjusted_at, price_adjusted_from_daily_rate, price_adjusted_by, price_adjust_reason)
  on public.bookings from public, anon, authenticated;

create or replace function public.set_booking_owner_and_earnings()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  list_rate numeric(10,2);
  booking_rate numeric(10,2);
  base_total numeric;
  linked_agent public.owner_agents%rowtype;
  referral text := current_setting('app.booking_agent_ref',true);
  expected_rate text := current_setting('app.booking_agent_expected_rate',true);
  booking_deposit numeric(10,2);
  booking_commission numeric(5,4);
  owner_uuid uuid;
  deposit_fraction numeric(4,3);
  window_hours numeric;
  selected_fee_mode text;
  available_credits numeric;
  selected_tier_min_days integer;
begin
  select c.owner_id, o.commission_rate, r.daily_rate, r.deposit_amount, o.deposit_percent, o.fee_mode
  into owner_uuid, booking_commission, list_rate, booking_deposit, deposit_fraction, selected_fee_mode
  from public.cars c
  join public.owners o on o.id = c.owner_id
  join public.car_rates r on r.car_id = c.id and r.mode = new.mode
  where c.id = new.car_id and c.is_active
    and ((new.mode = 'self_drive' and c.allows_self_drive) or (new.mode = 'with_driver' and c.allows_with_driver))
  for update of o;

  if not found or not public.owner_can_accept(owner_uuid) then
    raise exception 'This car is unavailable for bookings. Please choose another listing.';
  end if;
  if new.end_date < new.start_date then raise exception 'End date must be on or after start date.'; end if;

  if exists (
    select 1 from public.car_blocked_dates d
    where d.car_id = new.car_id
      and daterange(d.start_date, d.end_date, '[]') && daterange(new.start_date, new.end_date, '[]')
  ) then raise exception 'This car is blocked for one or more selected dates.'; end if;

  select coalesce((s.value #>> '{}')::numeric, 0.30) into window_hours
  from public.settings s where s.key = 'payment_window_hours';
  window_hours := coalesce(window_hours, 24);
  if window_hours < 1 or window_hours > 168 then window_hours := 24; end if;
  select coalesce(deposit_fraction, (s.value #>> '{}')::numeric, 0.30) into deposit_fraction
  from public.settings s where s.key = 'deposit_percent';
  deposit_fraction := greatest(0.1, least(1, coalesce(deposit_fraction, 0.30)));

  new.owner_id := owner_uuid;
  new.days := greatest(1, new.end_date - new.start_date);
  booking_rate := list_rate;
  new.list_daily_rate := list_rate;
  new.tier_min_days := null;
  new.deposit_fraction := deposit_fraction;
  new.price_adjusted_at := null;
  new.price_adjusted_by := null;
  new.price_adjust_reason := null;
  new.agent_id := null;
  new.agent_name := null;
  new.agent_markup_per_day := 0;
  new.agent_markup_total := 0;
  new.agent_payment_status := null;
  new.agent_paid_at := null;
  new.agent_paid_by := null;
  if referral ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    select a.* into linked_agent from public.owner_agents a join public.profiles p on p.id=a.profile_id
    where a.id=referral::uuid and a.owner_id=owner_uuid and a.status='active' and p.role='customer'
    for share of a;
    if found then
      if linked_agent.profile_id=new.customer_id then raise exception 'AGENT_SELF_BOOKING'; end if;
      new.agent_id := linked_agent.id;
      new.agent_name := linked_agent.name;
      new.agent_markup_per_day := public.agent_effective_markup(list_rate,linked_agent.max_markup_per_day,(
        select m.markup_per_day from public.agent_markups m
        where m.agent_id=linked_agent.id and m.car_id=new.car_id and m.mode=new.mode
      ));
      new.agent_markup_total := new.agent_markup_per_day * new.days;
      if new.agent_markup_total > 0 then new.agent_payment_status := 'owed'; end if;
    end if;
  end if;

  if new.agent_id is null then
    select t.daily_rate, t.min_days into booking_rate, selected_tier_min_days
    from public.car_rate_tiers t
    where t.car_id = new.car_id and t.mode = new.mode and t.min_days <= new.days
    order by t.min_days desc limit 1;
    if found then new.tier_min_days := selected_tier_min_days; else booking_rate := list_rate; end if;
  end if;

  base_total := booking_rate * new.days;
  new.daily_rate := booking_rate + new.agent_markup_per_day;
  new.total_price := base_total + new.agent_markup_total;
  if nullif(expected_rate,'') is not null and new.daily_rate is distinct from expected_rate::numeric then
    raise exception 'AGENT_QUOTE_CHANGED';
  end if;
  new.deposit_amount := case when new.mode = 'self_drive' then booking_deposit else 0 end;
  new.commission_rate := booking_commission;
  new.commission_amount := round(base_total * booking_commission, 2);
  if selected_fee_mode = 'credits' then
    select available into available_credits from public.calculate_owner_credit_state(owner_uuid);
    if available_credits < new.commission_amount then raise exception 'This owner cannot accept another booking right now.'; end if;
  end if;
  new.owner_earnings := base_total - new.commission_amount;
  new.amount_due_now := round(new.total_price * deposit_fraction, 2);
  new.balance_at_pickup := new.total_price - new.amount_due_now;
  new.payment_due_at := now() + make_interval(hours => window_hours::integer);
  new.status := 'awaiting_payment';
  new.payment := case when new.amount_due_now >= new.total_price then 'paid'::public.payment_status else 'unpaid'::public.payment_status end;
  return new;
end;
$$;

create function public.owner_adjust_booking_price(p_booking uuid, p_new_daily_rate numeric, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings%rowtype;
  owner_profile uuid;
  owner_active boolean;
  new_total numeric(10,2);
  new_commission numeric(10,2);
  new_owner_earnings numeric(10,2);
  new_due_now numeric(10,2);
  new_balance numeric(10,2);
  window_hours numeric;
  normalized_reason text := nullif(btrim(p_reason), '');
  updated public.bookings%rowtype;
  amount_text text;
  total_text text;
  due_text text;
  message_text text;
begin
  if auth.uid() is null then raise exception 'Sign in to adjust a booking price.'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'Booking unavailable.'; end if;
  select o.profile_id, o.is_active and o.archived_at is null into owner_profile, owner_active
    from public.owners o where o.id = b.owner_id;
  if owner_profile is distinct from auth.uid() or not coalesce(owner_active, false) then
    raise exception 'Only this vehicle’s owner can adjust the booking price.';
  end if;
  if b.status <> 'awaiting_payment' then raise exception 'The booking price can only change before payment.'; end if;
  if b.agent_id is not null then raise exception 'Agent bookings cannot be adjusted.'; end if;
  if b.payment is distinct from 'unpaid'::public.payment_status or coalesce(b.amount_paid_online, 0) > 0
    or exists (select 1 from public.payments p where p.booking_id = b.id) then
    raise exception 'The customer already sent a payment, so the price can no longer be changed.';
  end if;
  if p_new_daily_rate is null or p_new_daily_rate <= 0 or p_new_daily_rate <> trunc(p_new_daily_rate) then
    raise exception 'Enter a whole-peso daily price greater than zero.';
  end if;
  if p_new_daily_rate >= b.daily_rate then raise exception 'The new price must be lower than the current price.'; end if;
  if p_new_daily_rate < b.list_daily_rate * 0.5 then raise exception 'The new price cannot be lower than half the normal price.'; end if;
  if normalized_reason is not null and char_length(normalized_reason) > 120 then raise exception 'The reason must be 120 characters or fewer.'; end if;

  new_total := round(p_new_daily_rate * b.days, 2);
  new_commission := round(new_total * b.commission_rate, 2);
  new_owner_earnings := new_total - new_commission;
  new_due_now := round(new_total * b.deposit_fraction, 2);
  new_balance := new_total - new_due_now;
  select coalesce((s.value #>> '{}')::numeric, 24) into window_hours
    from public.settings s where s.key = 'payment_window_hours';
  window_hours := coalesce(window_hours, 24);
  if window_hours < 1 or window_hours > 168 then window_hours := 24; end if;

  update public.bookings set
    daily_rate = p_new_daily_rate,
    total_price = new_total,
    commission_amount = new_commission,
    owner_earnings = new_owner_earnings,
    amount_due_now = new_due_now,
    balance_at_pickup = new_balance,
    payment_due_at = clock_timestamp() + make_interval(hours => window_hours::integer),
    price_adjusted_at = clock_timestamp(),
    price_adjusted_from_daily_rate = b.daily_rate,
    price_adjusted_by = auth.uid(),
    price_adjust_reason = normalized_reason
  where id = b.id returning * into updated;

  perform public.audit_write('booking.price_adjusted','booking',b.id::text,b.reference,'Owner lowered the booking price',
    jsonb_build_object(
      'daily_rate',jsonb_build_object('from',b.daily_rate,'to',updated.daily_rate),
      'total_price',jsonb_build_object('from',b.total_price,'to',updated.total_price),
      'amount_due_now',jsonb_build_object('from',b.amount_due_now,'to',updated.amount_due_now)
    ), normalized_reason, jsonb_build_object('booking_id',b.id,'owner_id',b.owner_id,'actor_id',auth.uid()));

  amount_text := trim(to_char(updated.daily_rate, 'FM999,999,999,990'));
  total_text := trim(to_char(updated.total_price, 'FM999,999,999,990'));
  due_text := regexp_replace(trim(to_char(updated.amount_due_now, 'FM999,999,999,990.00')), '\.00$', '');
  message_text := format('Price lowered to ₱%s per day. New total ₱%s. Down payment ₱%s.', amount_text, total_text, due_text);
  insert into public.booking_messages(booking_id,sender_id,sender_role,body)
    values (b.id,auth.uid(),'owner',message_text);
  perform public.notify(b.customer_id,'booking_price_adjusted','The owner lowered your price',
    format('New total ₱%s. Down payment ₱%s. Review the updated amount before paying.',total_text,due_text),
    '/account/bookings/'||b.id::text||'/pay',b.id,'{in_app,email}',false,'price-adjusted:'||updated.price_adjusted_at::text);

  return jsonb_build_object(
    'daily_rate',updated.daily_rate,'list_daily_rate',updated.list_daily_rate,'days',updated.days,
    'total_price',updated.total_price,'commission_rate',updated.commission_rate,
    'commission_amount',updated.commission_amount,'owner_earnings',updated.owner_earnings,
    'amount_due_now',updated.amount_due_now,'balance_at_pickup',updated.balance_at_pickup,
    'payment_due_at',updated.payment_due_at,'price_adjusted_at',updated.price_adjusted_at
    ,'price_adjusted_from_daily_rate',updated.price_adjusted_from_daily_rate
  );
end;
$$;
revoke all on function public.owner_adjust_booking_price(uuid,numeric,text) from public, anon;
grant execute on function public.owner_adjust_booking_price(uuid,numeric,text) to authenticated;

