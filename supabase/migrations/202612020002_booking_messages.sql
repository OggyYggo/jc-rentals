create table if not exists public.booking_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer','owner','staff','agent')),
  body text not null check (char_length(body) between 1 and 2000),
  client_id uuid,
  quick_reply text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  reported_at timestamptz,
  reported_by uuid references auth.users(id),
  unique(sender_id, client_id)
);
create index if not exists booking_messages_thread_idx on public.booking_messages(booking_id, created_at);
create index if not exists booking_messages_unread_idx on public.booking_messages(booking_id, sender_id) where read_at is null;
alter table public.booking_messages enable row level security;
revoke all on public.booking_messages from anon, authenticated;
grant select on public.booking_messages to authenticated;

create table if not exists public.booking_message_email_limits (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  last_queued_at timestamptz not null default now(),
  primary key(booking_id, recipient_id)
);
alter table public.booking_message_email_limits enable row level security;
revoke all on public.booking_message_email_limits from anon, authenticated;

create or replace function public.can_access_booking_messages(p_booking uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists (
   select 1 from public.bookings b
   where b.id=p_booking and (
     b.customer_id=auth.uid()
     or exists(select 1 from public.owners o where o.id=b.owner_id and o.profile_id=auth.uid())
     or exists(select 1 from public.handover_actor(auth.uid()) a where a.owner_id=b.owner_id and a.role='staff')
     or exists(select 1 from public.owner_agents a where a.id=b.agent_id and a.profile_id=auth.uid() and a.status='active')
   )
 );
$$;
revoke all on function public.can_access_booking_messages(uuid) from public,anon;
grant execute on function public.can_access_booking_messages(uuid) to authenticated;
create policy booking_messages_participants_read on public.booking_messages for select to authenticated
  using (public.can_access_booking_messages(booking_id));

create or replace function public.booking_message_thread_info(p_booking uuid)
returns table(owner_id uuid,business_name text,customer_name text,vehicle_label text,end_date date,viewer_role text)
language sql stable security definer set search_path=public as $$
 select b.owner_id,o.business_name,coalesce(p.full_name,'Customer'),
   coalesce(concat_ws(' ',c.year,c.brand,c.model),'Rental vehicle'),b.end_date,
   case when b.customer_id=auth.uid() then 'customer'
     when o.profile_id=auth.uid() then 'owner'
     when exists(select 1 from public.handover_actor(auth.uid(),b.owner_id) a where a.role='staff') then 'staff'
     else 'agent' end
 from public.bookings b join public.owners o on o.id=b.owner_id join public.cars c on c.id=b.car_id
 left join public.profiles p on p.id=b.customer_id
 where b.id=p_booking and public.can_access_booking_messages(b.id)
$$;
revoke all on function public.booking_message_thread_info(uuid) from public,anon;
grant execute on function public.booking_message_thread_info(uuid) to authenticated;

create or replace function public.send_booking_message(p_booking uuid,p_body text,p_client_id uuid default null,p_quick_reply text default null)
returns public.booking_messages language plpgsql security definer set search_path=public as $$
declare b public.bookings%rowtype; v_role text; v_recipient uuid; v_sender text; v_vehicle text; v_message public.booking_messages%rowtype; v_channels text[]:='{in_app}'; v_had_unread boolean;
begin
 if auth.uid() is null then raise exception 'Sign in to send a message.'; end if;
 select * into b from public.bookings where id=p_booking for update;
 if not found or not public.can_access_booking_messages(p_booking) then raise exception 'This booking conversation is unavailable.'; end if;
 if char_length(btrim(coalesce(p_body,''))) not between 1 and 2000 then raise exception 'Message must be between 1 and 2000 characters.'; end if;
 if now() >= ((b.end_date + 8)::timestamp at time zone 'Asia/Manila') then raise exception 'Messaging for this booking has closed.'; end if;
 if exists(select 1 from public.booking_messages where booking_id=p_booking and sender_id=auth.uid() and created_at>now()-interval '1 hour' group by sender_id having count(*)>=30) then raise exception 'You have reached the hourly message limit.'; end if;
 if b.customer_id=auth.uid() then v_role:='customer'; select o.profile_id into v_recipient from public.owners o where o.id=b.owner_id;
 elsif exists(select 1 from public.owners o where o.id=b.owner_id and o.profile_id=auth.uid()) then v_role:='owner'; v_recipient:=b.customer_id;
 elsif exists(select 1 from public.owner_agents a where a.id=b.agent_id and a.profile_id=auth.uid() and a.status='active') then v_role:='agent'; v_recipient:=b.customer_id;
 else v_role:='staff'; v_recipient:=b.customer_id; end if;
 if b.status not in ('confirmed','picked_up','returned','completed') and
   (p_body ~* '(https?://|www\.|[[:alnum:]-]+\.[[:alpha:]]{2,}(/|\b))' or p_body ~ '(\+?63|0)9[0-9]{2}[ -]?[0-9]{3}[ -]?[0-9]{4}') then
   raise exception 'Share contact details after the owner confirms the booking.';
 end if;
 select exists(select 1 from public.booking_messages where booking_id=p_booking and sender_id=auth.uid() and read_at is null) into v_had_unread;
 insert into public.booking_messages(booking_id,sender_id,sender_role,body,client_id,quick_reply)
 values(p_booking,auth.uid(),v_role,btrim(p_body),p_client_id,p_quick_reply)
 on conflict(sender_id,client_id) do update set client_id=excluded.client_id
 returning * into v_message;
 if v_role='customer' then select coalesce(nullif(full_name,''),'Customer') into v_sender from public.profiles where id=auth.uid();
 else select coalesce(nullif(business_name,''),'Rental owner') into v_sender from public.owners where id=b.owner_id; end if;
 select concat_ws(' ',c.year,c.brand,c.model) into v_vehicle from public.cars c where c.id=b.car_id;
 if not exists(select 1 from public.booking_message_email_limits where booking_id=p_booking and recipient_id=v_recipient and last_queued_at>now()-interval '10 minutes')
   or not v_had_unread then
   v_channels:='{in_app,email}';
   insert into public.booking_message_email_limits(booking_id,recipient_id,last_queued_at) values(p_booking,v_recipient,now())
   on conflict(booking_id,recipient_id) do update set last_queued_at=excluded.last_queued_at;
 end if;
 perform public.notify(v_recipient,'booking_message','New booking message',v_sender||' · '||coalesce(v_vehicle,'Rental vehicle')||': '||left(btrim(p_body),140),
   case when v_role='customer' then '/owner/messages/'||p_booking::text else '/account/bookings/'||p_booking::text||'/messages' end,
   p_booking,v_channels,false,'booking-message:'||v_message.id::text);
 return v_message;
end; $$;
revoke all on function public.send_booking_message(uuid,text,uuid,text) from public,anon;
grant execute on function public.send_booking_message(uuid,text,uuid,text) to authenticated;

create or replace function public.mark_booking_thread_read(p_booking uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.can_access_booking_messages(p_booking) then raise exception 'This booking conversation is unavailable.'; end if;
 update public.booking_messages set read_at=now() where booking_id=p_booking and sender_id<>auth.uid() and read_at is null;
end; $$;
revoke all on function public.mark_booking_thread_read(uuid) from public,anon;
grant execute on function public.mark_booking_thread_read(uuid) to authenticated;

create or replace function public.report_booking_message(p_message uuid)
returns void language plpgsql security definer set search_path=public as $$
declare m public.booking_messages%rowtype;
begin
 select * into m from public.booking_messages where id=p_message;
 if not found or not public.can_access_booking_messages(m.booking_id) then raise exception 'Message unavailable.'; end if;
 update public.booking_messages set reported_at=coalesce(reported_at,now()),reported_by=coalesce(reported_by,auth.uid()) where id=p_message;
end; $$;
revoke all on function public.report_booking_message(uuid) from public,anon;
grant execute on function public.report_booking_message(uuid) to authenticated;

create or replace function public.my_booking_message_inbox()
returns table(booking_id uuid, peer_name text, vehicle_label text, start_date date, end_date date, booking_status text, last_body text, last_at timestamptz, unread_count bigint)
language sql stable security definer set search_path=public as $$
 select b.id,
   case when b.customer_id=auth.uid() then coalesce(o.business_name,'Rental owner') else coalesce(cp.full_name,'Customer') end,
   coalesce(c.year::text||' '||c.brand||' '||c.model,'Rental vehicle'),b.start_date,b.end_date,b.status,
   lm.body,lm.created_at,
   (select count(*) from public.booking_messages u where u.booking_id=b.id and u.sender_id<>auth.uid() and u.read_at is null)
 from public.bookings b join public.owners o on o.id=b.owner_id join public.cars c on c.id=b.car_id
 left join public.profiles cp on cp.id=b.customer_id
 left join lateral (select m.body,m.created_at from public.booking_messages m where m.booking_id=b.id order by m.created_at desc limit 1) lm on true
 where public.can_access_booking_messages(b.id) and exists(select 1 from public.booking_messages m where m.booking_id=b.id)
 order by lm.created_at desc nulls last
$$;
revoke all on function public.my_booking_message_inbox() from public,anon;
grant execute on function public.my_booking_message_inbox() to authenticated;

create or replace function public.admin_reported_message_threads()
returns table(booking_id uuid, reported_count bigint, last_reported_at timestamptz)
language sql stable security definer set search_path=public as $$
 select booking_id,count(*),max(reported_at) from public.booking_messages
 where public.is_admin() and reported_at is not null group by booking_id order by max(reported_at) desc
$$;
revoke all on function public.admin_reported_message_threads() from public,anon;
grant execute on function public.admin_reported_message_threads() to authenticated;

create or replace function public.admin_read_reported_booking_messages(p_booking uuid)
returns setof public.booking_messages language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() or not exists(select 1 from public.booking_messages where booking_id=p_booking and reported_at is not null) then raise exception 'Reported thread unavailable.'; end if;
 perform public.audit_write('message.admin_viewed','booking',p_booking::text,'Booking message thread','Admin viewed reported booking messages');
 return query select * from public.booking_messages where booking_id=p_booking order by created_at;
end; $$;
revoke all on function public.admin_read_reported_booking_messages(uuid) from public,anon;
grant execute on function public.admin_read_reported_booking_messages(uuid) to authenticated;

do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
   alter publication supabase_realtime add table public.booking_messages;
 end if;
exception when duplicate_object then null; end $$;
