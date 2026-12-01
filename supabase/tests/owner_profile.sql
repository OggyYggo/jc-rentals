-- Run on a disposable database after applying all migrations.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
 ('a1200000-0000-4000-8000-000000000001', 'owner-profile-a@example.invalid', '{"full_name":"Owner A"}'),
 ('a1200000-0000-4000-8000-000000000002', 'owner-profile-b@example.invalid', '{"full_name":"Owner B"}'),
 ('a1200000-0000-4000-8000-000000000003', 'owner-profile-c@example.invalid', '{"full_name":"Customer"}');
update public.profiles set role = 'owner' where id in
 ('a1200000-0000-4000-8000-000000000001', 'a1200000-0000-4000-8000-000000000002');

insert into public.owners (id, profile_id, business_name, contact_phone, fee_mode, payment_qr_verified) values
 ('b1200000-0000-4000-8000-000000000001', 'a1200000-0000-4000-8000-000000000001', 'Owner A Rentals', null, 'credits', false),
 ('b1200000-0000-4000-8000-000000000002', 'a1200000-0000-4000-8000-000000000002', 'Owner B Rentals', '+639111111111', 'invoice', true);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a1200000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"a1200000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select public.owner_update_contact(' Updated Owner ', '(0917) 123-4567');
select public.owner_update_contact('Updated Owner', '+639171234567');
do $$
declare
  assignment text;
begin
  assert exists (select 1 from public.owner_profile_summary()
    where business_name = 'Owner A Rentals' and contact_phone = '+639171234567' and not has_password);
  assert exists (select 1 from public.owner_listing_status() where not can_accept and reason = 'qr');

  begin
    perform public.owner_update_contact('Another Name', '555');
    raise exception 'Invalid phone was accepted';
  exception when raise_exception then
    assert sqlerrm = 'Enter a name and a Philippine mobile number.';
  end;

  -- Even a caller who sets the marker cannot perform the privileged write.
  perform set_config('app.owner_contact_update', 'on', true);
  foreach assignment in array array['contact_phone = ''+639111111111''', 'business_name = ''Wrong Shop''',
    'is_active = false', 'commission_rate = 0.10', 'fee_mode = ''invoice'''] loop
    begin
      execute 'update public.owners set ' || assignment || ' where id = ''b1200000-0000-4000-8000-000000000001''';
      raise exception 'Protected update was accepted';
    exception when raise_exception or insufficient_privilege then
      assert sqlerrm = 'Only administrators can change business access, fees, deposit percent, and QR verification.'
        or sqlstate = '42501';
    end;
  end loop;
end;
$$;

select set_config('request.jwt.claim.sub', 'a1200000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"a1200000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
begin
  assert not exists (select 1 from public.owner_profile_summary());
  assert not exists (select 1 from public.owner_listing_status());
  begin
    perform public.owner_update_contact('An invalid caller', '+639171234567');
    raise exception 'Customer updated owner details';
  exception when raise_exception then
    assert sqlerrm = 'Owner access required.';
  end;
end;
$$;

reset role;
-- Invoice-mode profiles suppress credits, and inactive owners retain profile access.
update public.owners set is_active = false where id = 'b1200000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1200000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"a1200000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
begin
  assert exists (select 1 from public.owner_profile_summary()
    where fee_mode = 'invoice' and available is null and qr_status = 'verified');
  assert exists (select 1 from public.owner_listing_status() where not can_accept and reason = 'inactive');
end;
$$;

reset role;
do $$
begin
  assert (select full_name from public.profiles where id = 'a1200000-0000-4000-8000-000000000001') = 'Updated Owner';
  assert (select full_name from public.profiles where id = 'a1200000-0000-4000-8000-000000000002') = 'Owner B';
  assert (select contact_phone from public.owners where id = 'b1200000-0000-4000-8000-000000000002') = '+639111111111';
  assert (select count(*) from public.audit_log where action = 'owner.contact_updated'
    and actor_id = 'a1200000-0000-4000-8000-000000000001'
    and entity_id = 'b1200000-0000-4000-8000-000000000001'
    and changes = '{"full_name":{"to":"Updated"},"contact_phone":{"to":"Updated"}}') = 1;
end;
$$;
rollback;
