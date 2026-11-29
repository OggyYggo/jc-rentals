create table public.customer_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email))),
  full_name text not null,
  phone text,
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  cancelled_at timestamptz,
  last_sent_at timestamptz,
  send_count integer not null default 0,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  terms_accepted_at timestamptz,
  channel text not null check (channel in ('email','link')),
  delivery_id uuid,
  delivery_until timestamptz
);
create index customer_invites_email_idx on public.customer_invites(email);
create unique index customer_invites_pending_idx on public.customer_invites(email)
  where accepted_at is null and cancelled_at is null;
alter table public.customer_invites enable row level security;
revoke all on public.customer_invites from public, anon, authenticated;
grant select on public.customer_invites to authenticated, service_role;
create policy customer_invites_admin on public.customer_invites for select to authenticated using ((select public.is_admin()));

create table public.customer_invite_attempts (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.customer_invites(id),
  admin_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index customer_invite_attempt_admin_idx on public.customer_invite_attempts(admin_id,created_at);
create index customer_invite_attempt_invite_idx on public.customer_invite_attempts(invite_id,created_at);
alter table public.customer_invite_attempts enable row level security;
revoke all on public.customer_invite_attempts from public, anon, authenticated;

create function public.manage_customer_invite(
  p_operation text, p_email text default null, p_name text default null,
  p_phone text default null, p_channel text default null, p_id uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  address text := lower(btrim(p_email));
  invite public.customer_invites%rowtype;
  account auth.users%rowtype;
  profile public.profiles%rowtype;
  attempt uuid;
  branded_email text;
  channel_name text;
begin
  if actor is null or not coalesce(public.is_admin(),false) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_operation not in ('create','resend','cancel') or p_operation is null then
    return jsonb_build_object('kind','invalid');
  end if;
  if p_operation <> 'create' then
    select email into address from public.customer_invites where id = p_id;
    if not found then return jsonb_build_object('kind','closed'); end if;
  elsif address is null or length(address) > 120 or address !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      or coalesce(length(btrim(p_name)),0) not between 2 and 80
      or (p_phone is not null and p_phone !~ '^\+639[0-9]{9}$')
      or p_channel is null or p_channel not in ('email','link') then
    return jsonb_build_object('kind','invalid');
  end if;

  -- A consistent lock order serializes both rolling limits and same-address operations.
  perform pg_advisory_xact_lock(hashtextextended('customer-invite/admin/' || actor::text,0));
  perform pg_advisory_xact_lock(hashtextextended('customer-invite/email/' || address,0));
  if p_operation = 'create' then
    select * into invite from public.customer_invites where email = address and accepted_at is null and cancelled_at is null for update;
  else
    select * into invite from public.customer_invites where id = p_id and accepted_at is null and cancelled_at is null for update;
    if not found then return jsonb_build_object('kind','closed'); end if;
  end if;
  if invite.delivery_until > now() then return jsonb_build_object('kind','busy'); end if;
  select * into account from auth.users u where lower(u.email) = address
    order by (u.email_confirmed_at is not null or u.last_sign_in_at is not null) desc
    limit 1 for update;
  branded_email := left(address,1) || '***@' || split_part(address,'@',2);

  if p_operation = 'cancel' then
    if account.id is not null and account.raw_user_meta_data->>'customer_invite_id' = invite.id::text then
      -- A verified or previously signed-in identity must never be removed.
      if account.email_confirmed_at is not null or account.last_sign_in_at is not null
          or nullif(account.encrypted_password,'') is not null
          or account.invited_at is null
          or exists (select 1 from public.profiles where id = account.id and role <> 'customer')
          or exists (select 1 from public.owner_staff where profile_id = account.id) then
        return jsonb_build_object('kind','closed');
      end if;
      delete from auth.users where id = account.id;
    end if;
    update public.customer_invites set cancelled_at = now(), delivery_until = null, delivery_id = null where id = invite.id;
    perform public.audit_write('customer_invite.cancelled','customer_invite',invite.id::text,branded_email,
      'Customer invitation cancelled','{}',null,jsonb_build_object('channel',invite.channel));
    return jsonb_build_object('kind','cancelled');
  end if;

  if account.id is not null and (
      invite.id is null or account.raw_user_meta_data->>'customer_invite_id' is distinct from invite.id::text
      or account.email_confirmed_at is not null or account.last_sign_in_at is not null
      or nullif(account.encrypted_password,'') is not null
      or exists (select 1 from public.profiles where id = account.id and role <> 'customer')
      or exists (select 1 from public.owner_staff where profile_id = account.id)
  ) then
    select * into profile from public.profiles where id = account.id;
    if profile.role = 'customer' and not exists (select 1 from public.owner_staff where profile_id = account.id) then
      return jsonb_build_object('kind','customer','id',profile.id,'name',profile.full_name,'joined',profile.created_at,
        'bookings',(select count(*) from public.bookings where customer_id = profile.id));
    end if;
    return jsonb_build_object('kind','other_account');
  end if;
  if p_operation = 'create' and invite.id is not null then
    return jsonb_build_object('kind','pending','id',invite.id);
  end if;

  if (select count(*) from public.customer_invite_attempts where admin_id = actor and created_at > now() - interval '1 hour') >= 20
     or (select count(*) from public.customer_invite_attempts t join public.customer_invites i on i.id = t.invite_id
         where i.email = address and t.created_at > now() - interval '1 day') >= 3 then
    return jsonb_build_object('kind','rate_limit');
  end if;

  channel_name := coalesce(p_channel,invite.channel);
  if channel_name not in ('email','link') or channel_name is null then return jsonb_build_object('kind','invalid'); end if;
  if p_operation = 'create' then
    insert into public.customer_invites(email,full_name,phone,invited_by,channel)
      values(address,btrim(p_name),p_phone,actor,channel_name) returning * into invite;
  end if;
  insert into public.customer_invite_attempts(invite_id,admin_id) values(invite.id,actor) returning id into attempt;
  update public.customer_invites set delivery_id = attempt, delivery_until = now() + interval '2 minutes'
    where id = invite.id;

  perform public.audit_write(case when p_operation = 'create' then 'customer_invite.created' else 'customer_invite.resent' end,
    'customer_invite',invite.id::text,branded_email,
    case when p_operation = 'create' then 'Customer invitation created' else 'Customer invitation resend requested' end,
    '{}',null,jsonb_build_object('channel',channel_name));
  return jsonb_build_object('kind','reserved','id',invite.id,'attempt',attempt,'email',invite.email,
    'name',invite.full_name,'phone',invite.phone,'channel',channel_name);
end;
$$;
revoke all on function public.manage_customer_invite(text,text,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.manage_customer_invite(text,text,text,text,text,uuid) to authenticated;

-- In the Auth transaction, reject a stale generation or one targeting an unrelated
-- unconfirmed signup. Pending invite IDs are correlation IDs, never credentials.
create function public.guard_customer_invite_generation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pending public.customer_invites%rowtype; bound_invite uuid;
begin
  if new.raw_user_meta_data->>'customer_invite_id' is distinct from old.raw_user_meta_data->>'customer_invite_id' then
    select id into bound_invite from public.customer_invites
      where auth_user_id = old.id and accepted_at is null and cancelled_at is null;
    if bound_invite is not null then raise exception 'Customer invitation identity cannot be changed'; end if;
  end if;
  if old.invited_at is not null and old.email_confirmed_at is null and new.email_confirmed_at is not null
     and old.raw_user_meta_data ? 'customer_invite_id' and not exists (
       select 1 from public.customer_invites i where i.id::text = old.raw_user_meta_data->>'customer_invite_id'
         and i.auth_user_id = old.id and i.accepted_at is null and i.cancelled_at is null and i.expires_at > now()
     ) then
    raise exception 'Customer invitation has expired';
  end if;
  if new.invited_at is null or new.invited_at is not distinct from old.invited_at then return new; end if;
  select * into pending from public.customer_invites
    where email = lower(new.email) and accepted_at is null and cancelled_at is null;
  if pending.delivery_until > now() and new.raw_user_meta_data->>'customer_invite_id' is distinct from pending.id::text then
    raise exception 'Customer invitation identity mismatch';
  end if;
  if new.raw_user_meta_data ? 'customer_invite_id' and
     (pending.id is null or pending.delivery_until is null or pending.delivery_until <= now()
      or new.raw_user_meta_data->>'customer_invite_id' is distinct from pending.id::text
      or nullif(new.encrypted_password,'') is not null) then
    raise exception 'Customer invitation is not active';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_customer_invite_generation() from public, anon, authenticated;
create trigger guard_customer_invite_generation before update of invited_at, email_confirmed_at, raw_user_meta_data on auth.users
for each row execute function public.guard_customer_invite_generation();

-- Auth assigns a random password during verification, before confirming the
-- email in the same transaction. Reject a password committed while it is unconfirmed.
create function public.guard_unconfirmed_invitee_password() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from auth.users u join public.customer_invites i on i.auth_user_id = u.id
      where u.id = new.id and u.email_confirmed_at is null and nullif(u.encrypted_password,'') is not null
        and i.accepted_at is null and i.cancelled_at is null
  ) then raise exception 'Customer invitation must be verified before setting a password'; end if;
  return null;
end;
$$;
revoke all on function public.guard_unconfirmed_invitee_password() from public, anon, authenticated;
create constraint trigger guard_unconfirmed_invitee_password
after update of encrypted_password on auth.users deferrable initially deferred
for each row when (new.encrypted_password is distinct from old.encrypted_password)
execute function public.guard_unconfirmed_invitee_password();

create function public.finish_customer_invite_delivery(p_id uuid,p_attempt uuid,p_channel text,p_generated boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare invite public.customer_invites%rowtype; identity_id uuid;
begin
  select * into invite from public.customer_invites where id = p_id and delivery_id = p_attempt
    and accepted_at is null and cancelled_at is null and delivery_until > now() for update;
  if not found then return false; end if;
  if p_generated then
    if p_channel is null or p_channel not in ('email','link') then return false; end if;
    select id into identity_id from auth.users where lower(email) = invite.email
      and raw_user_meta_data->>'customer_invite_id' = invite.id::text and invited_at is not null
      and nullif(encrypted_password,'') is null;
    if identity_id is null then return false; end if;
    update public.customer_invites set auth_user_id = identity_id, channel = p_channel,
      expires_at = now() + interval '7 days', last_sent_at = now(), send_count = send_count + 1,
      delivery_id = null, delivery_until = null where id = p_id;
  else
    update public.customer_invites set delivery_id = null, delivery_until = null where id = p_id;
  end if;
  return true;
end;
$$;
revoke all on function public.finish_customer_invite_delivery(uuid,uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.finish_customer_invite_delivery(uuid,uuid,text,boolean) to service_role;

create function public.accept_customer_invite(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare invite public.customer_invites%rowtype; person uuid := auth.uid();
begin
  select * into invite from public.customer_invites where id = p_id and auth_user_id = person
    and accepted_at is null and cancelled_at is null and expires_at > now() for update;
  if not found or not exists (
    select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = person and p.role = 'customer' and lower(u.email) = invite.email
      and u.raw_user_meta_data->>'customer_invite_id' = invite.id::text
      and u.email_confirmed_at is not null and u.last_sign_in_at is not null
  ) or exists (select 1 from public.owner_staff where profile_id = person) then
    return false;
  end if;
  update public.profiles set full_name = invite.full_name, phone = coalesce(invite.phone,phone) where id = person and role = 'customer';
  update public.customer_invites set accepted_at = now(), delivery_until = null, delivery_id = null where id = p_id;
  perform public.audit_write('customer_invite.accepted','customer_invite',invite.id::text,
    left(invite.email,1) || '***@' || split_part(invite.email,'@',2),'Customer invitation accepted','{}',null,
    jsonb_build_object('channel',invite.channel,'invited_by',invite.invited_by));
  return true;
end;
$$;
revoke all on function public.accept_customer_invite(uuid) from public, anon, authenticated;
grant execute on function public.accept_customer_invite(uuid) to authenticated;

create function public.customer_invite_setup() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare person uuid := auth.uid(); invite public.customer_invites%rowtype;
begin
  select i.* into invite from public.customer_invites i join public.profiles p on p.id = i.auth_user_id
    join auth.users u on u.id = p.id
    where p.id = person and p.role = 'customer' and i.cancelled_at is null and lower(u.email) = i.email;
  if not found or exists (select 1 from public.owner_staff where profile_id = person) then return null; end if;
  if invite.accepted_at is null then return jsonb_build_object('pending',true,'completed',false); end if;
  return jsonb_build_object('name',invite.full_name,'email',invite.email,'completed',invite.terms_accepted_at is not null);
end;
$$;
revoke all on function public.customer_invite_setup() from public, anon, authenticated;
grant execute on function public.customer_invite_setup() to authenticated;

-- The server calls this after a successful Auth password update. A verified
-- session by itself is insufficient because Auth may assign a random password.
create function public.complete_customer_invite_setup(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.customer_invites i set terms_accepted_at = coalesce(i.terms_accepted_at,now())
    from auth.users u, public.profiles p
    where i.auth_user_id = p_user and u.id = p_user and p.id = p_user and p.role = 'customer'
      and i.cancelled_at is null and i.accepted_at is not null and lower(u.email) = i.email
      and nullif(u.encrypted_password,'') is not null
      and not exists (select 1 from public.owner_staff where profile_id = p_user);
  return found;
end;
$$;
revoke all on function public.complete_customer_invite_setup(uuid) from public, anon, authenticated;
grant execute on function public.complete_customer_invite_setup(uuid) to service_role;
