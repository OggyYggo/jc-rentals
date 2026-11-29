begin;

insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at)
values ('95000000-0000-4000-8000-000000000001','invite-admin@example.test','{}',now()),
       ('95000000-0000-4000-8000-000000000002','person@example.test','{"full_name":"Existing Customer"}',now()),
       ('95000000-0000-4000-8000-000000000003','invite-owner@example.test','{}',now()),
       ('95000000-0000-4000-8000-000000000006','invite-staff@example.test','{}',now());
update public.profiles set role = 'admin' where id = '95000000-0000-4000-8000-000000000001';
update public.profiles set role = 'owner' where id = '95000000-0000-4000-8000-000000000003';

insert into public.owners(id,profile_id,business_name)
values ('95000000-0000-4000-8000-000000000007','95000000-0000-4000-8000-000000000003','Fixture Rentals');
insert into public.owner_staff(owner_id,profile_id,display_name,email,status,invited_by)
values ('95000000-0000-4000-8000-000000000007','95000000-0000-4000-8000-000000000006','Staff','invite-staff@example.test','active','95000000-0000-4000-8000-000000000003');

set local role anon;
do $$
begin
  begin
    perform public.manage_customer_invite('create','no@example.test','No Access',null,'email');
    raise exception 'Signed-out caller can invite';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.customer_invites;
    raise exception 'Signed-out caller can read invitations';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$
declare person text;
begin
  foreach person in array array['95000000-0000-4000-8000-000000000002','95000000-0000-4000-8000-000000000003','95000000-0000-4000-8000-000000000006'] loop
    perform set_config('request.jwt.claim.sub',person,true);
    begin
      perform public.manage_customer_invite('create','no@example.test','No Access',null,'email');
      raise exception 'Non-admin can invite';
    exception when insufficient_privilege then null; end;
    if exists(select 1 from public.customer_invites) then raise exception 'Non-admin can read invitations'; end if;
  end loop;
end $$;
select set_config('request.jwt.claim.sub','95000000-0000-4000-8000-000000000001',true);
do $$
declare attempt jsonb;
begin
  if public.manage_customer_invite('create','PERSON@example.test','New Name',null,'email')->>'kind' <> 'customer' then
    raise exception 'Customer duplicate not identified';
  end if;
  if public.manage_customer_invite('create','invite-owner@example.test','New Name',null,'link')->>'kind' <> 'other_account' then
    raise exception 'Owner duplicate not identified';
  end if;
  attempt := public.manage_customer_invite('create','Invitee@example.test','New Customer','+639171234567','email');
  if attempt->>'kind' <> 'reserved' then raise exception 'Create did not reserve'; end if;
  if public.manage_customer_invite('create','invitee@example.test','New Customer',null,'email')->>'kind' <> 'busy' then
    raise exception 'Concurrent send is not excluded';
  end if;
end $$;
reset role;

do $$
declare row public.customer_invites%rowtype;
begin
  select * into row from public.customer_invites where email = 'invitee@example.test';
  insert into auth.users(id,email,raw_user_meta_data)
  values ('95000000-0000-4000-8000-000000000004',row.email,jsonb_build_object('customer_invite_id',row.id,'full_name',row.full_name));
  update auth.users set invited_at = now() where id = '95000000-0000-4000-8000-000000000004';
  if not public.finish_customer_invite_delivery(row.id,row.delivery_id,'email',true) then raise exception 'Delivery could not be recorded'; end if;
end $$;

set local role authenticated;
do $$
declare row public.customer_invites%rowtype;
begin
  select * into row from public.customer_invites where email = 'invitee@example.test';
  if row.send_count <> 1 then raise exception 'First delivery not counted'; end if;
  perform set_config('request.jwt.claim.sub','95000000-0000-4000-8000-000000000002',true);
  if exists (select 1 from public.customer_invites) then raise exception 'Pending invite leaked to customer'; end if;
  if has_function_privilege(current_user,'public.complete_customer_invite_setup(uuid)','execute') then
    raise exception 'Customer could finalize setup directly';
  end if;
  perform set_config('request.jwt.claim.sub','95000000-0000-4000-8000-000000000001',true);
  if public.manage_customer_invite('create',row.email,row.full_name,null,'email')->>'kind' <> 'pending' then
    raise exception 'Pending invite not returned';
  end if;
  if public.manage_customer_invite('resend',p_id=>row.id,p_channel=>'link')->>'kind' <> 'reserved' then raise exception 'Resend failed'; end if;
end $$;
reset role;

do $$
declare row public.customer_invites%rowtype;
begin
  select * into row from public.customer_invites where email = 'invitee@example.test';
  perform public.finish_customer_invite_delivery(row.id,row.delivery_id,'link',true);
  perform public.manage_customer_invite('resend',p_id=>row.id);
  select * into row from public.customer_invites where id = row.id;
  perform public.finish_customer_invite_delivery(row.id,row.delivery_id,'link',true);
  if public.manage_customer_invite('resend',p_id=>row.id)->>'kind' <> 'rate_limit' then raise exception 'Email limit missing'; end if;
  begin
    update auth.users set encrypted_password = 'unconfirmed-fixture' where id = row.auth_user_id;
    set constraints auth.guard_unconfirmed_invitee_password immediate;
    raise exception 'An unconfirmed password was committed';
  exception when raise_exception then
    if sqlerrm <> 'Customer invitation must be verified before setting a password' then raise; end if;
  end;
  update auth.users set encrypted_password = 'temporary-fixture' where id = row.auth_user_id;
  update auth.users set email_confirmed_at = now(), last_sign_in_at = now() where id = row.auth_user_id;
  set constraints auth.guard_unconfirmed_invitee_password immediate;
  if public.manage_customer_invite('cancel',p_id=>row.id)->>'kind' <> 'closed' then raise exception 'Verified identity can be cancelled'; end if;
  perform set_config('request.jwt.claim.sub',row.auth_user_id::text,true);
  if not public.accept_customer_invite(row.id) or public.accept_customer_invite(row.id) then raise exception 'Acceptance is not one time'; end if;
  if not exists (select 1 from public.profiles where id = row.auth_user_id and role = 'customer' and full_name = row.full_name and phone = row.phone) then
    raise exception 'Invited profile invalid';
  end if;
  if (public.customer_invite_setup()->>'completed')::boolean then raise exception 'Temporary Auth password finalized setup'; end if;
  update auth.users set encrypted_password = 'fixture' where id = row.auth_user_id;
  if not public.complete_customer_invite_setup(row.auth_user_id) or not (public.customer_invite_setup()->>'completed')::boolean then raise exception 'Setup could not be completed'; end if;
  if exists (select 1 from public.bookings where customer_id = row.auth_user_id)
     or exists (select 1 from public.customer_selfies where customer_id = row.auth_user_id) then raise exception 'Invite created booking or selfie'; end if;
  perform set_config('request.jwt.claim.sub','95000000-0000-4000-8000-000000000001',true);
  if public.manage_customer_invite('cancel',p_id=>row.id)->>'kind' <> 'closed' then raise exception 'Accepted account can be cancelled'; end if;
  if not exists (select 1 from public.audit_log where action = 'customer_invite.accepted' and entity_id = row.id::text and entity_label = 'i***@example.test') then
    raise exception 'Masked acceptance audit missing';
  end if;
end $$;

do $$
declare attempt jsonb; target uuid; ref public.customer_invites%rowtype;
begin
  attempt := public.manage_customer_invite('create','unused@example.test','Another Customer',null,'link');
  target := (attempt->>'id')::uuid;
  insert into auth.users(id,email,raw_user_meta_data) values
    ('95000000-0000-4000-8000-000000000005','unused@example.test',jsonb_build_object('customer_invite_id',target));
  update auth.users set invited_at = now() where id = '95000000-0000-4000-8000-000000000005';
  perform public.finish_customer_invite_delivery(target,(attempt->>'attempt')::uuid,'link',true);
  update public.customer_invites set expires_at = now() - interval '1 day' where id = target;
  begin
    update auth.users set email_confirmed_at = now() where id = '95000000-0000-4000-8000-000000000005';
    raise exception 'Expired identity was confirmed';
  exception when raise_exception then
    if sqlerrm <> 'Customer invitation has expired' then raise; end if;
  end;
  attempt := public.manage_customer_invite('resend',p_id=>target);
  perform public.finish_customer_invite_delivery(target,(attempt->>'attempt')::uuid,'link',true);
  select * into ref from public.customer_invites where id = target;
  if ref.expires_at <= now() then raise exception 'Resend did not renew expired invitation'; end if;
  if public.manage_customer_invite('cancel',p_id=>target)->>'kind' <> 'cancelled' then raise exception 'Cancel failed'; end if;
  if exists (select 1 from auth.users where email = 'unused@example.test') then raise exception 'Unused identity not revoked'; end if;
  if not exists (select 1 from public.audit_log where action = 'customer_invite.cancelled' and entity_id = target::text) then raise exception 'Cancel audit missing'; end if;
  for counter in 1..15 loop
    if public.manage_customer_invite('create','limit' || counter || '@example.test','Limit Customer',null,'email')->>'kind' <> 'reserved' then
      raise exception 'Admin hourly limit reached early';
    end if;
  end loop;
  if public.manage_customer_invite('create','limit21@example.test','Limit Customer',null,'email')->>'kind' <> 'rate_limit' then
    raise exception 'Admin hourly limit missing';
  end if;
end $$;

rollback;
