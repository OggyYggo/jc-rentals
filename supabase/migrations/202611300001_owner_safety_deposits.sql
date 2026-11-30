alter table public.owners
  add column safety_deposit_mode text not null default 'none'
    check (safety_deposit_mode in ('none', 'required')),
  add column safety_deposit_car numeric(10,2),
  add column safety_deposit_motorcycle numeric(10,2);

-- Rank by frequency, then take the lower amount when equally common.
with amounts as (
  select c.owner_id, coalesce(c.vehicle_type::text, 'car') as kind,
    r.deposit_amount, count(*) as frequency
  from public.car_rates r join public.cars c on c.id = r.car_id
  where r.mode = 'self_drive' and r.deposit_amount > 0
  group by 1, 2, 3
), choices as (
  select distinct on (owner_id, kind) owner_id, kind,
    greatest(100, least(100000, round(deposit_amount))) as amount
  from amounts order by owner_id, kind, frequency desc, deposit_amount
), defaults as (
  select owner_id, max(amount) filter (where kind = 'car') as car,
    max(amount) filter (where kind = 'motorcycle') as motorcycle
  from choices group by owner_id
)
update public.owners o set safety_deposit_mode = 'required',
  safety_deposit_car = coalesce(d.car, d.motorcycle),
  safety_deposit_motorcycle = coalesce(d.motorcycle, d.car)
from defaults d where d.owner_id = o.id;

alter table public.owners add constraint owner_safety_deposit_amounts check (
  (safety_deposit_mode = 'none' and safety_deposit_car is null and safety_deposit_motorcycle is null)
  or (safety_deposit_mode = 'required'
    and safety_deposit_car is not null and safety_deposit_car between 100 and 100000
    and safety_deposit_car = trunc(safety_deposit_car)
    and safety_deposit_motorcycle is not null and safety_deposit_motorcycle between 100 and 100000
    and safety_deposit_motorcycle = trunc(safety_deposit_motorcycle))
);

-- The invoker role is authenticated on a direct API write and the migration
-- role inside the security-definer setter. Existing payment settings stay writable.
create function public.guard_owner_safety_deposits() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    if new.safety_deposit_mode <> 'none' or new.safety_deposit_car is not null or new.safety_deposit_motorcycle is not null then
      raise exception 'Use the owner safety deposit setting.';
    end if;
    return new;
  end if;
  if
    (new.safety_deposit_mode, new.safety_deposit_car, new.safety_deposit_motorcycle)
      is distinct from (old.safety_deposit_mode, old.safety_deposit_car, old.safety_deposit_motorcycle) then
    raise exception 'Use the owner safety deposit setting.';
  end if;
  return new;
end;
$$;

create trigger guard_owner_safety_deposits
before insert or update of safety_deposit_mode, safety_deposit_car, safety_deposit_motorcycle on public.owners
for each row execute function public.guard_owner_safety_deposits();

create function public.owner_set_safety_deposit(p_mode text, p_car numeric, p_motorcycle numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  previous public.owners%rowtype;
begin
  if p_mode = 'none' then
    p_car := null;
    p_motorcycle := null;
  elsif p_mode is distinct from 'required'
      or p_car is null or p_car not between 100 and 100000 or p_car <> trunc(p_car)
      or p_motorcycle is null or p_motorcycle not between 100 and 100000 or p_motorcycle <> trunc(p_motorcycle) then
    raise exception 'Enter whole pesos from ₱100 to ₱100,000 for both vehicle types.';
  end if;

  select o.* into previous
  from public.owners o join public.profiles p on p.id = o.profile_id
  where o.profile_id = auth.uid() and o.archived_at is null and p.role = 'owner'
  for update of o;
  if not found then raise exception 'Owner access required.'; end if;
  if (previous.safety_deposit_mode, previous.safety_deposit_car, previous.safety_deposit_motorcycle)
      is not distinct from (p_mode, p_car, p_motorcycle) then return; end if;

  update public.owners set safety_deposit_mode = p_mode,
    safety_deposit_car = p_car, safety_deposit_motorcycle = p_motorcycle
  where id = previous.id;

  perform public.audit_write('owner.safety_deposit_setting', 'owner', previous.id::text,
    previous.business_name, 'Changed safety deposit setting', jsonb_build_object(
      'safety_deposit_mode', jsonb_build_object('from', previous.safety_deposit_mode, 'to', p_mode),
      'safety_deposit_car', jsonb_build_object('from', previous.safety_deposit_car::text, 'to', p_car::text),
      'safety_deposit_motorcycle', jsonb_build_object('from', previous.safety_deposit_motorcycle::text, 'to', p_motorcycle::text)
    ));
end;
$$;

revoke all on function public.owner_set_safety_deposit(text, numeric, numeric) from public, anon, authenticated;
grant execute on function public.owner_set_safety_deposit(text, numeric, numeric) to authenticated;
