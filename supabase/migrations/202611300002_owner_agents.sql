create table public.owner_agents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners(id),
  profile_id uuid references public.profiles(id),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  status text not null default 'invited' check (status in ('invited','active','removed')),
  max_markup_per_day numeric(10,2) check (max_markup_per_day >= 0),
  invite_token_hash text unique,
  invite_expires_at timestamptz,
  created_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index owner_agents_current_email on public.owner_agents(owner_id,email) where status <> 'removed';
create unique index owner_agents_active_profile on public.owner_agents(profile_id) where status = 'active';
create index owner_agents_profile_history on public.owner_agents(profile_id);

create table public.agent_markups (
  agent_id uuid not null references public.owner_agents(id),
  car_id uuid not null references public.cars(id),
  mode public.rental_mode not null,
  markup_per_day numeric(10,2) not null check (markup_per_day >= 0),
  primary key (agent_id, car_id, mode)
);
alter table public.bookings
  add column agent_id uuid references public.owner_agents(id),
  add column agent_name text,
  add column agent_markup_per_day numeric(10,2) not null default 0,
  add column agent_markup_total numeric(12,2) not null default 0,
  add column agent_payment_status text check (agent_payment_status in ('owed','paid','void')),
  add column agent_paid_at timestamptz,
  add column agent_paid_by uuid references public.profiles(id);
create index bookings_agent_created_idx on public.bookings(agent_id,created_at desc) where agent_id is not null;

alter table public.owner_agents enable row level security;
alter table public.agent_markups enable row level security;
revoke all on public.owner_agents, public.agent_markups from public, anon, authenticated;
grant select (id,owner_id,profile_id,name,email,status,max_markup_per_day,invite_expires_at,created_at,removed_at)
  on public.owner_agents to authenticated;
grant select on public.agent_markups to authenticated;
create policy owner_agents_read on public.owner_agents for select to authenticated using (
  (profile_id = (select auth.uid()) and (status = 'active' or removed_at > now() - interval '90 days'))
  or (select public.is_admin())
  or exists (select 1 from public.owners o where o.id = owner_id and o.profile_id = (select auth.uid()) and o.archived_at is null)
);
create policy agent_markups_read on public.agent_markups for select to authenticated using (
  exists (select 1 from public.owner_agents a where a.id = agent_id)
);

-- A shared effective limit keeps public quotes and bookings aligned after a cap
-- or base-rate change, without altering historical booking snapshots.
create function public.agent_markup_hard_limit_fraction()
returns numeric language sql immutable set search_path = '' as $$ select 1::numeric $$;

create function public.agent_effective_markup(p_rate numeric,p_cap numeric,p_markup numeric)
returns numeric language sql immutable set search_path = '' as $$
  select greatest(0,least(p_rate * public.agent_markup_hard_limit_fraction(),p_cap,coalesce(p_markup,0)))
$$;

create function public.agent_owner_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select o.id from public.owners o join public.profiles p on p.id=o.profile_id
  where o.profile_id=auth.uid() and p.role='owner' and o.is_active and o.archived_at is null
$$;

create function public.agent_audit(p_action text,p_agent uuid,p_owner uuid,p_label text,p_summary text,p_changes jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  select public.audit_write('agent.'||p_action,'agent',p_agent::text,public.audit_safe_note(p_label),
    p_summary,p_changes,null,jsonb_build_object('owner_id',p_owner))
$$;

create function public.agent_invite_token(p_agent uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.owner_agents%rowtype;
  token text := encode(public.pickup_random_bytes(32),'hex');
begin
  update public.owner_agents set invite_token_hash=encode(sha256(convert_to(token,'UTF8')),'hex'),
    invite_expires_at=now()+interval '7 days'
  where id=p_agent returning * into strict a;
  return jsonb_build_object('id',a.id,'token',token,'email',a.email,
    'business',(select business_name from public.owners where id=a.owner_id));
end;
$$;

create function public.owner_invite_agent(p_name text,p_email text,p_cap numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := public.agent_owner_id();
  agent uuid;
  agent_name text := btrim(p_name);
  agent_email text := lower(btrim(p_email));
begin
  if owner is null then raise exception 'AGENT_NOT_ALLOWED'; end if;
  if agent_name is null or char_length(agent_name) not between 1 and 100 or agent_name ~ '[[:cntrl:]]'
    or agent_email is null or char_length(agent_email)>254 or agent_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or (p_cap is not null and (p_cap not between 0 and 99999999.99 or p_cap <> round(p_cap,2)))
  then raise exception 'AGENT_INVALID_DETAILS'; end if;
  perform public.staff_invite_rate(owner);
  insert into public.owner_agents(owner_id,name,email,max_markup_per_day)
  values(owner,agent_name,agent_email,p_cap)
  on conflict (owner_id,email) where status <> 'removed' do nothing returning id into agent;
  if agent is null then raise exception 'AGENT_DUPLICATE'; end if;
  perform public.agent_audit('invited',agent,owner,agent_name,'Agent invited');
  return public.agent_invite_token(agent);
end;
$$;

create function public.owner_resend_agent_invite(p_agent uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.owner_agents%rowtype;
begin
  select * into a from public.owner_agents where id=p_agent and owner_id=public.agent_owner_id() and status='invited' for update;
  if not found then raise exception 'AGENT_NOT_ALLOWED'; end if;
  perform public.staff_invite_rate(a.owner_id);
  perform public.agent_audit('invite_resent',a.id,a.owner_id,a.name,'Agent invite resent');
  return public.agent_invite_token(a.id);
end;
$$;

create function public.owner_remove_agent(p_agent uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.owner_agents%rowtype;
begin
  update public.owner_agents set status='removed', removed_at=now(),invite_token_hash=null,invite_expires_at=null
  where id=p_agent and owner_id=public.agent_owner_id() and status <> 'removed' returning * into a;
  if not found then raise exception 'AGENT_NOT_ALLOWED'; end if;
  perform public.agent_audit('removed',a.id,a.owner_id,a.name,'Agent removed');
end;
$$;

create function public.owner_set_agent_cap(p_agent uuid,p_cap numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.owner_agents%rowtype;
begin
  if p_cap is not null and (p_cap not between 0 and 99999999.99 or p_cap <> round(p_cap,2)) then raise exception 'AGENT_INVALID_DETAILS'; end if;
  select * into a from public.owner_agents where id=p_agent and owner_id=public.agent_owner_id() and status <> 'removed' for update;
  if not found then raise exception 'AGENT_NOT_ALLOWED'; end if;
  if a.max_markup_per_day is not distinct from p_cap then return; end if;
  update public.owner_agents set max_markup_per_day=p_cap where id=a.id;
  perform public.agent_audit('cap_changed',a.id,a.owner_id,a.name,'Agent markup cap changed',
    jsonb_build_object('max_markup_per_day',jsonb_build_object('from',a.max_markup_per_day::text,'to',p_cap::text)));
end;
$$;

-- The opaque, expiring token is the capability for this read-only login screen.
create function public.agent_invite_preview(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name',a.name,'email',a.email,'business',o.business_name)
  from public.owner_agents a join public.owners o on o.id=a.owner_id
  where p_token ~ '^[a-f0-9]{64}$' and a.invite_token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
    and a.status='invited' and a.invite_expires_at>now() and o.is_active and o.archived_at is null
$$;

create function public.agent_accept_invite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.owner_agents%rowtype;
begin
  if auth.uid() is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'AGENT_INVITE_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended('owner-linked-role:' || auth.uid()::text,0));
  select s.* into a from public.owner_agents s join public.owners o on o.id=s.owner_id
  where s.invite_token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex')
    and s.status='invited' and s.invite_expires_at>clock_timestamp() and o.is_active and o.archived_at is null for update of s;
  if not found then raise exception 'AGENT_INVITE_INVALID'; end if;
  if not exists (select 1 from auth.users u join public.profiles p on p.id=u.id
    where u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=a.email and p.role='customer')
    or exists (select 1 from public.owner_staff s where s.profile_id=auth.uid() and s.status<>'removed')
    or exists (select 1 from public.owner_agents s where s.profile_id=auth.uid() and s.status='active')
  then raise exception 'AGENT_INVITE_ACCOUNT'; end if;
  update public.owner_agents set profile_id=auth.uid(),status='active',invite_token_hash=null,invite_expires_at=null where id=a.id;
  perform public.agent_audit('accepted',a.id,a.owner_id,a.name,'Agent invite accepted');
  return a.id;
end;
$$;

create function public.agent_set_markup(p_car uuid,p_mode text,p_markup numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.owner_agents%rowtype; rate numeric; old_markup numeric;
begin
  select s.* into a from public.owner_agents s join public.owners o on o.id=s.owner_id join public.profiles p on p.id=s.profile_id
  where s.profile_id=auth.uid() and s.status='active' and o.is_active and o.archived_at is null and p.role='customer'
  for update of s;
  if not found then raise exception 'AGENT_NOT_ALLOWED'; end if;
  select r.daily_rate into rate from public.cars c join public.car_rates r on r.car_id=c.id
  where c.id=p_car and c.owner_id=a.owner_id and c.is_active and r.mode::text=p_mode
    and ((p_mode='self_drive' and c.allows_self_drive) or (p_mode='with_driver' and c.allows_with_driver))
  for share of r;
  if not found then raise exception 'AGENT_NOT_ALLOWED'; end if;
  if p_markup is null or p_markup not between 0 and 99999999.99 or p_markup <> round(p_markup,2)
    or p_markup > public.agent_effective_markup(rate,a.max_markup_per_day,rate)
  then raise exception 'AGENT_MARKUP_LIMIT'; end if;
  select m.markup_per_day into old_markup from public.agent_markups m where m.agent_id=a.id and m.car_id=p_car and m.mode::text=p_mode;
  if old_markup is not distinct from p_markup then return; end if;
  insert into public.agent_markups(agent_id,car_id,mode,markup_per_day) values(a.id,p_car,p_mode::public.rental_mode,p_markup)
  on conflict (agent_id,car_id,mode) do update set markup_per_day=excluded.markup_per_day;
  perform public.audit_write('agent.markup_set','agent',a.id::text,public.audit_safe_note(a.name),'Vehicle markup changed',
    jsonb_build_object('markup_per_day',jsonb_build_object('from',old_markup::text,'to',p_markup::text)),
    null,jsonb_build_object('owner_id',a.owner_id,'car_id',p_car,'mode',p_mode));
end;
$$;

create function public.agent_memberships()
returns table(id uuid,name text,business text,active boolean,max_markup_per_day numeric)
language sql stable security definer set search_path = '' as $$
  select a.id,a.name,o.business_name,a.status='active' and o.is_active and o.archived_at is null,a.max_markup_per_day
  from public.owner_agents a join public.owners o on o.id=a.owner_id join public.profiles p on p.id=a.profile_id
  where a.profile_id=auth.uid() and p.role='customer'
    and (a.status='active' or a.removed_at > now()-interval '90 days')
  order by (a.status='active') desc,a.created_at desc
$$;

create function public.agent_vehicles()
returns table(car_id uuid,vehicle text,photo text,mode text,owner_rate numeric,markup numeric,max_markup numeric)
language sql stable security definer set search_path = '' as $$
  select c.id,concat_ws(' ',c.brand,c.model,c.year),photo.path,r.mode::text,r.daily_rate,
    public.agent_effective_markup(r.daily_rate,a.max_markup_per_day,m.markup_per_day),
    public.agent_effective_markup(r.daily_rate,a.max_markup_per_day,r.daily_rate)
  from public.owner_agents a join public.profiles p on p.id=a.profile_id join public.owners o on o.id=a.owner_id
  join public.cars c on c.owner_id=o.id join public.car_rates r on r.car_id=c.id
  left join public.agent_markups m on m.agent_id=a.id and m.car_id=c.id and m.mode=r.mode
  left join lateral (select coalesce(cp.thumb_path,cp.path) path from public.car_photos cp where cp.car_id=c.id order by cp.sort_order,cp.id limit 1) photo on true
  where a.profile_id=auth.uid() and p.role='customer' and a.status='active' and o.is_active and o.archived_at is null and c.is_active
    and ((r.mode='self_drive' and c.allows_self_drive) or (r.mode='with_driver' and c.allows_with_driver))
  order by c.brand,c.model,c.id,r.mode
$$;

create function public.agent_booking_rows(p_agent uuid default null)
returns table(id uuid,agent_id uuid,reference text,vehicle text,start_date date,end_date date,
  amount numeric,status text,earned_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id,a.id,b.reference,concat_ws(' ',c.brand,c.model),b.start_date,b.end_date,b.agent_markup_total,
    case when b.agent_payment_status='void' then 'void' when b.agent_payment_status='paid' then 'paid'
      when b.status='completed' then case when b.agent_markup_total>0 then 'owed' else 'none' end else 'pending' end,
    case when b.status='completed' then coalesce(b.completed_at, b.end_date::timestamp at time zone 'Asia/Manila') end
  from public.bookings b join public.owner_agents a on a.id=b.agent_id join public.cars c on c.id=b.car_id
  where (p_agent is null or a.id=p_agent) and (
    a.owner_id=public.agent_owner_id()
    or (a.profile_id=auth.uid() and (a.status='active' or a.removed_at > now()-interval '90 days')
      and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='customer'))
  )
  order by b.created_at desc,b.id
$$;

create function public.owner_mark_agent_paid(p_booking_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := public.agent_owner_id();
  item record;
  expected_agent uuid;
  changed integer := 0;
begin
  if owner is null or coalesce(cardinality(p_booking_ids),0)=0 then raise exception 'AGENT_NOT_ALLOWED'; end if;
  for item in
    select b.id,b.agent_id,b.agent_markup_total,b.agent_payment_status,b.status,a.name
    from public.bookings b join public.owner_agents a on a.id=b.agent_id
    where b.id=any(p_booking_ids) and b.owner_id=owner and a.owner_id=owner order by b.id
    for update of b
  loop
    expected_agent := coalesce(expected_agent,item.agent_id);
    if item.agent_id<>expected_agent or item.status <> 'completed' or item.agent_payment_status is distinct from 'owed' then
      raise exception 'AGENT_BOOKING_NOT_OWED';
    end if;
    update public.bookings set agent_payment_status='paid',agent_paid_by=auth.uid(),agent_paid_at=now() where id=item.id;
    perform public.audit_write('agent.booking_paid','agent',item.agent_id::text,public.audit_safe_note(item.name),
      'Agent booking marked paid',jsonb_build_object('agent_payment_status',jsonb_build_object('from','owed','to','paid')),
      null,jsonb_build_object('owner_id',owner,'booking_id',item.id));
    changed := changed+1;
  end loop;
  if changed <> cardinality(p_booking_ids) then raise exception 'AGENT_BOOKING_NOT_OWED'; end if;
end;
$$;

-- Public sharing returns only the display name and all-in price for one active listing and mode.
create function public.agent_listing_quote(p_ref uuid,p_car uuid,p_mode public.rental_mode)
returns table(agent_name text,daily_rate numeric)
language sql stable security definer set search_path = '' as $$
  select a.name,r.daily_rate + public.agent_effective_markup(r.daily_rate,a.max_markup_per_day,m.markup_per_day)
  from public.owner_agents a join public.profiles p on p.id=a.profile_id join public.owners o on o.id=a.owner_id
  join public.cars c on c.owner_id=o.id join public.car_rates r on r.car_id=c.id
  left join public.agent_markups m on m.agent_id=a.id and m.car_id=c.id and m.mode=r.mode
  where a.id=p_ref and a.status='active' and p.role='customer' and o.is_active and o.archived_at is null and c.is_active
    and c.id=p_car and r.mode=p_mode
    and ((r.mode='self_drive' and c.allows_self_drive) or (r.mode='with_driver' and c.allows_with_driver))
$$;

create function public.guard_agent_booking() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') and
    (new.agent_id,new.agent_name,new.agent_markup_per_day,new.agent_markup_total,new.agent_payment_status,new.agent_paid_at,new.agent_paid_by)
    is distinct from
    (old.agent_id,old.agent_name,old.agent_markup_per_day,old.agent_markup_total,old.agent_payment_status,old.agent_paid_at,old.agent_paid_by)
  then raise exception 'AGENT_NOT_ALLOWED'; end if;
  if new.agent_id is not null and new.status in ('cancelled','rejected','expired') then
    new.agent_payment_status := 'void';
  end if;
  return new;
end;
$$;
create trigger guard_agent_booking before update on public.bookings for each row execute function public.guard_agent_booking();

revoke all on function public.agent_markup_hard_limit_fraction(), public.agent_effective_markup(numeric,numeric,numeric),
  public.agent_owner_id(), public.agent_audit(text,uuid,uuid,text,text,jsonb), public.agent_invite_token(uuid),
  public.guard_agent_booking() from public,anon,authenticated;
revoke all on function public.owner_invite_agent(text,text,numeric), public.owner_resend_agent_invite(uuid),
  public.owner_remove_agent(uuid), public.owner_set_agent_cap(uuid,numeric), public.owner_mark_agent_paid(uuid[]),
  public.agent_accept_invite(text), public.agent_set_markup(uuid,text,numeric), public.agent_memberships(), public.agent_vehicles(),
  public.agent_booking_rows(uuid), public.agent_invite_preview(text), public.agent_listing_quote(uuid,uuid,public.rental_mode)
  from public,anon,authenticated;
grant execute on function public.owner_invite_agent(text,text,numeric), public.owner_resend_agent_invite(uuid),
  public.owner_remove_agent(uuid), public.owner_set_agent_cap(uuid,numeric), public.owner_mark_agent_paid(uuid[]),
  public.agent_accept_invite(text), public.agent_set_markup(uuid,text,numeric), public.agent_memberships(), public.agent_vehicles(),
  public.agent_booking_rows(uuid) to authenticated;
grant execute on function public.agent_invite_preview(text), public.agent_listing_quote(uuid,uuid,public.rental_mode) to anon,authenticated;

create or replace function public.set_booking_owner_and_earnings()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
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
begin
  select c.owner_id, o.commission_rate, r.daily_rate, r.deposit_amount, o.deposit_percent, o.fee_mode
  into owner_uuid, booking_commission, booking_rate, booking_deposit, deposit_fraction, selected_fee_mode
  from public.cars c
  join public.owners o on o.id = c.owner_id
  join public.car_rates r on r.car_id = c.id and r.mode = new.mode
  where c.id = new.car_id and c.is_active
    and ((new.mode = 'self_drive' and c.allows_self_drive) or (new.mode = 'with_driver' and c.allows_with_driver))
  -- Serialize admission and fee posting for this owner across different cars.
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
  base_total := booking_rate * new.days;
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
      new.agent_markup_per_day := public.agent_effective_markup(booking_rate,linked_agent.max_markup_per_day,(
        select m.markup_per_day from public.agent_markups m
        where m.agent_id=linked_agent.id and m.car_id=new.car_id and m.mode=new.mode
      ));
      new.agent_markup_total := new.agent_markup_per_day * new.days;
      if new.agent_markup_total > 0 then new.agent_payment_status := 'owed'; end if;
    end if;
  end if;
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

-- Booking input carries an agent UUID only. Scope it to the existing verified
-- service-role booking path so direct inserts cannot supply referral money.
create function public.create_agent_policy_accepted_booking(
  p_customer_id uuid,p_car_id uuid,p_mode public.rental_mode,p_start date,p_end date,
  p_pickup_time time,p_pickup_location text,p_itinerary text,p_version text,
  p_ref_owner_id uuid,p_ref_car_id uuid,p_ref_src text,p_agent_ref uuid,p_expected_rate numeric
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  previous_ref text := current_setting('app.booking_agent_ref',true);
  previous_rate text := current_setting('app.booking_agent_expected_rate',true);
  booking uuid;
begin
  perform set_config('app.booking_agent_ref',coalesce(p_agent_ref::text,''),true);
  perform set_config('app.booking_agent_expected_rate',coalesce(p_expected_rate::text,''),true);
  booking := public.create_policy_accepted_booking(p_customer_id,p_car_id,p_mode,p_start,p_end,
    p_pickup_time,p_pickup_location,p_itinerary,p_version,p_ref_owner_id,p_ref_car_id,p_ref_src);
  perform set_config('app.booking_agent_ref',coalesce(previous_ref,''),true);
  perform set_config('app.booking_agent_expected_rate',coalesce(previous_rate,''),true);
  return booking;
end;
$$;
revoke all on function public.create_agent_policy_accepted_booking(uuid,uuid,public.rental_mode,date,date,time,text,text,text,uuid,uuid,text,uuid,numeric)
  from public,anon,authenticated;
grant execute on function public.create_agent_policy_accepted_booking(uuid,uuid,public.rental_mode,date,date,time,text,text,text,uuid,uuid,text,uuid,numeric)
  to service_role;

create or replace function public.staff_accept_invite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.owner_staff%rowtype;
begin
  if auth.uid() is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'STAFF_INVITE_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended('owner-linked-role:' || auth.uid()::text,0));
  if exists(select 1 from public.owner_agents a where a.profile_id=auth.uid() and a.status='active') then
    raise exception 'STAFF_INVITE_ACCOUNT';
  end if;
  select staff.* into s from public.owner_staff staff join public.owners o on o.id=staff.owner_id
  where staff.invite_token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and staff.status='invited'
    and staff.invite_expires_at>clock_timestamp() and o.is_active and o.archived_at is null for update of staff;
  if not found then raise exception 'STAFF_INVITE_INVALID'; end if;
  if not exists(select 1 from auth.users u join public.profiles p on p.id=u.id
    where u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=s.email and p.role='customer') then
    raise exception 'STAFF_INVITE_ACCOUNT'; end if;
  update public.owner_staff set profile_id=auth.uid(),status='active',accepted_at=now(),updated_at=now(),
    invite_token_hash=null,invite_expires_at=null where id=s.id;
  perform public.audit_write('staff.accepted','staff',s.id::text,public.audit_safe_note(s.display_name),'Staff invite accepted','{}',null,jsonb_build_object('owner_id',s.owner_id));
  return s.owner_id;
end;
$$;

create or replace function public.issue_payment_receipt()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  next_number text;
  b public.bookings%rowtype;
  confirmation_id uuid;
begin
  if old.status = 'verified' or new.status <> 'verified' or new.confirmed_channel is null then return new; end if;
  select * into strict b from public.bookings where id = new.booking_id;
  next_number := nextval('public.receipt_seq')::text;
  insert into public.payment_receipts (payment_id,booking_id,receipt_no,details,created_at)
  select new.id,b.id,'KB-'||to_char(new.verified_at at time zone 'Asia/Manila','YYYY')||'-'||lpad(next_number,greatest(6,length(next_number)),'0'),
    jsonb_build_object('booking_reference',b.reference,'owner_name',o.business_name,
      'customer_name',customer.full_name,'vehicle',concat_ws(' ',c.brand,c.model),'start_date',b.start_date,'end_date',b.end_date,
      'mode',b.mode,'pickup',coalesce(pickup.address,b.pickup_location),'amount',new.amount,'balance',b.balance_at_pickup,'total',b.total_price,'agent_name',b.agent_name,
      'safety_deposit',case when b.mode = 'self_drive' then b.deposit_amount else null end,
      'channel',coalesce(nullif(o.payment_method_label,''),'Owner QR')),
    new.verified_at
  from public.owners o, public.cars c, public.profiles customer
  left join public.pickup_locations pickup on pickup.id = b.pickup_location_id and pickup.owner_id = b.owner_id
  where o.id = b.owner_id and c.id = b.car_id and customer.id = b.customer_id
  returning id into strict confirmation_id;
  perform public.notify(b.customer_id,'booking_payment_confirmation','Booking payment confirmation',
    'Your reservation payment confirmation is available.','/api/receipts/'||confirmation_id||'/pdf',b.id,
    '{in_app,email}',true,'receipt:'||confirmation_id);
  return new;
end;
$$;

create or replace function public.get_my_pickup_pass(p_booking uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  b public.bookings%rowtype;
  p public.booking_pickup_passes%rowtype;
  window_dates record;
  day date := (now() at time zone 'Asia/Manila')::date;
  pass_state text;
  label text;
begin
  select * into b from public.bookings where id = p_booking and customer_id = auth.uid();
  if not found then return null; end if;
  select * into p from public.booking_pickup_passes where booking_id = b.id and owner_id = b.owner_id;
  select * into window_dates from public.pickup_window(b);
  pass_state := case
    when b.status in ('cancelled','rejected') or p.status = 'revoked' then 'cancelled'
    when b.status = 'expired' then 'expired'
    when b.status = 'picked_up' and p.status = 'used' and public.pickup_return_enabled() then 'return_ready'
    when b.status in ('picked_up','returned','completed') then 'used'
    when b.status <> 'confirmed' or p.status is distinct from 'active' then 'not_ready'
    when day > window_dates.valid_until then 'expired'
    when day = b.start_date then 'today'
    else 'ready'
  end;
  select concat_ws(' ',brand,model) into label from public.cars where id = b.car_id;
  return jsonb_build_object('state',pass_state,'reference',b.reference,'start_date',b.start_date,'end_date',b.end_date,
    'pickup_time',b.pickup_time,'vehicle_label',label,'mode',b.mode,'total_price',b.total_price,'agent_name',b.agent_name,
    'balance_at_pickup',case when b.payment = 'paid' then 0 else b.balance_at_pickup end,
    'deposit_amount',case when b.mode = 'self_drive' then b.deposit_amount else 0 end,
    'valid_from',window_dates.valid_from,'valid_until',window_dates.valid_until,
    'used_at',coalesce(p.used_at,(select max(created_at) from public.booking_pickup_events where booking_id = b.id and kind = 'manual')))
    || case when pass_state in ('ready','today') then jsonb_build_object('token',p.token,'backup_code',p.backup_code,'rotations',p.rotations) when pass_state = 'return_ready' then jsonb_build_object('token',p.token) else '{}'::jsonb end;
end;
$$;

-- Keep the customer's retained fee and refund calculation intact. Only the
-- owner-rate share of that fee can contribute to platform commission.
create function public.agent_base_cancellation_fee(p_fee numeric,p_total numeric,p_markup numeric)
returns numeric language sql immutable set search_path = '' as $$
  select case when p_markup > 0 and p_total > 0 then round(p_fee * (p_total-p_markup) / p_total,2) else p_fee end
$$;
revoke all on function public.agent_base_cancellation_fee(numeric,numeric,numeric) from public,anon,authenticated;

create or replace function public.calculate_booking_cancellation(b public.bookings, p_mode text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor_role text;
  kind text;
  failure text;
  fee numeric := 0;
  paid numeric := b.amount_paid_online;
begin
  if auth.uid() is null then raise exception 'Not allowed.'; end if;
  actor_role := case when public.is_admin() then 'admin'
    when exists (select 1 from public.owners where id = b.owner_id and profile_id = auth.uid()) then 'owner'
    when b.customer_id = auth.uid() then 'customer' end;
  if actor_role is null then raise exception 'Not allowed.'; end if;
  if p_mode is null or p_mode not in ('auto','full_refund','no_show','apply_policy')
    or (actor_role = 'customer' and p_mode <> 'auto')
    or (actor_role = 'owner' and p_mode = 'apply_policy') then raise exception 'Invalid cancellation mode.'; end if;

  if b.status not in ('awaiting_payment','payment_review','confirmed') then
    failure := 'This booking can no longer be cancelled.';
  elsif actor_role = 'customer' and now() >= b.rental_starts_at then
    failure := 'Customers can only cancel before the rental starts.';
  elsif p_mode = 'no_show' and b.start_date > (now() at time zone 'Asia/Manila')::date then
    failure := 'A no-show can only be recorded on or after the rental start date.';
  end if;

  kind := case when paid = 0 then 'free'
    when p_mode = 'no_show' then 'no_show'
    when actor_role = 'owner' then 'owner'
    when actor_role = 'admin' and p_mode = 'full_refund' then 'admin_full'
    when actor_role = 'admin' then 'admin_policy'
    when now() <= b.cancel_free_until then 'free' else 'late' end;
  if kind in ('late','no_show','admin_policy') then
    fee := round(paid * b.cancel_fee_percent / 100, 2);
  end if;

  return jsonb_build_object('can_cancel', failure is null, 'error', failure, 'role', actor_role,
    'kind', kind, 'paid', paid, 'fee', fee, 'refund', paid - fee,
    'commission', round(public.agent_base_cancellation_fee(fee,b.total_price,b.agent_markup_total) * b.commission_rate, 2),
    'free_until', b.cancel_free_until, 'fee_percent', b.cancel_fee_percent);
end;
$$;

create or replace function public.reconcile_cancelled_booking_invoice()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.platform_fee_charged or new.status <> 'cancelled' or old.status = 'cancelled' then return new; end if;
  update public.commission_invoices i
  set (total_bookings, gross_amount, commission_due) = (
    select count(*), coalesce(sum(case when b.status = 'cancelled' then public.agent_base_cancellation_fee(b.cancel_fee_amount,b.total_price,b.agent_markup_total) else b.total_price-b.agent_markup_total end), 0),
      coalesce(sum(b.commission_amount), 0)
    from public.bookings b
    where b.owner_id = i.owner_id and not b.platform_fee_charged
      and date_trunc('month', b.created_at at time zone 'Asia/Manila')::date = i.period_month
      and (b.status in ('confirmed','picked_up','returned','completed') or (b.status = 'cancelled' and b.cancel_fee_amount > 0))
  )
  where i.owner_id = new.owner_id and i.status = 'unpaid'
    and i.period_month = date_trunc('month', new.created_at at time zone 'Asia/Manila')::date;
  return new;
end;
$$;

create or replace function public.admin_generate_monthly_invoices(p_period_month date)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  created_count integer;
  grace_days integer;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  select coalesce((value #>> '{}')::integer, 7) into grace_days
  from public.settings where key = 'invoice_grace_days';
  grace_days := coalesce(grace_days, 7);
  lock table public.commission_invoices in share row exclusive mode;
  insert into public.commission_invoices (owner_id, period_month, total_bookings, gross_amount, commission_due, due_date)
  select b.owner_id, date_trunc('month', p_period_month)::date, count(*), sum(case when b.status = 'cancelled' then public.agent_base_cancellation_fee(b.cancel_fee_amount,b.total_price,b.agent_markup_total) else b.total_price-b.agent_markup_total end), sum(b.commission_amount),
         (date_trunc('month', p_period_month) + interval '1 month' + make_interval(days => grace_days))::date
  from public.bookings b join public.owners o on o.id = b.owner_id
  where o.fee_mode = 'invoice'
    and date_trunc('month', b.created_at at time zone 'Asia/Manila')::date = date_trunc('month', p_period_month)::date
    and not b.platform_fee_charged
    and (b.status in ('confirmed', 'picked_up', 'returned', 'completed') or (b.status = 'cancelled' and b.cancel_fee_amount > 0))
  group by b.owner_id
  on conflict (owner_id, period_month) do nothing;
  get diagnostics created_count = row_count;
  return created_count;
end;
$$;

create function public.admin_unmark_agent_paid(p_booking uuid,p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; reason text;
begin
  if not coalesce(public.is_admin(),false) then raise exception 'AGENT_NOT_ALLOWED'; end if;
  reason := public.require_dashboard_reason(p_reason);
  select * into b from public.bookings where id=p_booking and status='completed' and agent_payment_status='paid' for update;
  if not found then raise exception 'AGENT_BOOKING_NOT_OWED'; end if;
  update public.bookings set agent_payment_status='owed',agent_paid_by=null,agent_paid_at=null where id=b.id;
  perform public.audit_write('agent.booking_payment_reversed','agent',b.agent_id::text,public.audit_safe_note(b.agent_name),
    'Agent booking payment record reversed',jsonb_build_object('agent_payment_status',jsonb_build_object('from','paid','to','owed')),
    reason,jsonb_build_object('owner_id',b.owner_id,'booking_id',b.id));
end;
$$;
revoke all on function public.admin_unmark_agent_paid(uuid,text) from public,anon,authenticated;
grant execute on function public.admin_unmark_agent_paid(uuid,text) to authenticated;
