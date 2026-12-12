-- Run after all migrations in a disposable database. Every fixture rolls back.
begin;

create function pg_temp.person(n int) returns uuid language sql immutable as $$
  select ('ad100000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.owner_id(n int) returns uuid language sql immutable as $$
  select ('ad200000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.car_id(n int) returns uuid language sql immutable as $$
  select ('ad300000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.claim(n int) returns text language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub',pg_temp.person(n),'role','authenticated')::text,true)
$$;
create function pg_temp.expect_error(statement text, expected text) returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'Expected error: %', expected;
exception when others then
  assert position(expected in sqlerrm) > 0 and sqlerrm <> 'Expected error: '||expected, sqlerrm;
end
$$;

insert into auth.users(id,email,raw_user_meta_data)
values (pg_temp.person(1),'price-owner@example.invalid','{"full_name":"Price owner"}'::jsonb);
update public.profiles set role='owner' where id=pg_temp.person(1);
insert into public.owners(id,profile_id,business_name)
values (pg_temp.owner_id(1),pg_temp.person(1),'Price fixture');
-- The active-car limit checks the effective plan as the listing owner.
select pg_temp.claim(1);
insert into public.cars(id,owner_id,brand,model)
values (pg_temp.car_id(1),pg_temp.owner_id(1),'Fixture','Discount car');
insert into public.car_rates(car_id,mode,daily_rate,deposit_amount)
values (pg_temp.car_id(1),'self_drive',1400,500);

set local role authenticated;
select pg_temp.claim(1);
select public.owner_replace_car_rate_tiers(pg_temp.car_id(1),'self_drive',
  '[{"min_days":3,"daily_rate":1300},{"min_days":7,"daily_rate":1200}]'::jsonb);

do $$ begin
  assert (select array_agg(selected.daily_rate order by days)
    from (values (1),(2),(3),(6),(7),(30)) durations(days)
    cross join lateral (
      select coalesce((select t.daily_rate from public.car_rate_tiers t
        where t.car_id=pg_temp.car_id(1) and t.mode='self_drive' and t.min_days <= durations.days
        order by t.min_days desc limit 1),1400::numeric) daily_rate
    ) selected) = array[1400,1400,1300,1300,1200,1200]::numeric[];
end $$;

select pg_temp.expect_error($$select public.owner_replace_car_rate_tiers(pg_temp.car_id(1),'self_drive',
  '[{"min_days":2,"daily_rate":1350},{"min_days":3,"daily_rate":1300},{"min_days":7,"daily_rate":1200},{"min_days":30,"daily_rate":1100}]'::jsonb)$$,
  'up to 3 discounts');
select pg_temp.expect_error($$select public.owner_replace_car_rate_tiers(pg_temp.car_id(1),'self_drive',
  '[{"min_days":3,"daily_rate":1400}]'::jsonb)$$,'below the normal price');
select pg_temp.expect_error($$select public.owner_replace_car_rate_tiers(pg_temp.car_id(1),'self_drive',
  '[{"min_days":3,"daily_rate":1200},{"min_days":7,"daily_rate":1300}]'::jsonb)$$,
  'Longer-rental prices');
select pg_temp.expect_error($$select public.owner_replace_car_rate_tiers(pg_temp.car_id(1),'self_drive',
  '[{"min_days":3,"daily_rate":1300},{"min_days":3,"daily_rate":1200}]'::jsonb)$$,
  'unique');
select pg_temp.expect_error($$update public.bookings set total_price=1 where false$$,'permission denied');

reset role;
rollback;
