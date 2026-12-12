begin;
insert into auth.users(id,email,raw_user_meta_data)
select ('81000000-0000-4000-8000-00000000000'||n)::uuid,'page'||n||'@example.invalid','{}' from generate_series(1,4) n;
update public.profiles set role='owner' where id::text like '81000000-0000-4000-8000-00000000000_' and right(id::text,1) in ('1','2');
update public.profiles set role='admin' where id='81000000-0000-4000-8000-000000000003';
insert into public.owners(id,profile_id,business_name,contact_phone,payment_qr_verified,fee_mode)
select id,id,'Island Wheels','09123456789',true,'invoice' from public.profiles where role='owner' and id::text like '81000000-0000-4000-8000-00000000000_';
do $$
declare oid uuid:='81000000-0000-4000-8000-000000000001'; other uuid:='81000000-0000-4000-8000-000000000002'; x text;
begin
 assert not has_table_privilege('anon','public.owner_public_pages','select');
 assert not has_table_privilege('authenticated','public.owner_public_pages','update');
 foreach x in array array['admin','kb-shop','a--b','ab','a-','oWner',repeat('a',31)] loop assert not private.valid_page_slug(x); end loop;
 foreach x in array array['0912 345 6789','+63','1234567','a@example.com','@island','m.me/foo','https://test','fb.com'] loop assert private.contains_contact_details(x,true); end loop;
 assert not private.contains_contact_details('@island') and private.contains_contact_details('0912 345 6789');
 perform set_config('request.jwt.claim.sub',oid::text,true);
 assert not public.owner_has_public_page(oid);
 insert into public.cars(id,owner_id,brand,model) values(oid,oid,'Island','Fixture');
 assert public.public_listing_owner(oid)->>'business_name'='Island Wheels';
 assert public.public_listing_owner(oid)->>'slug' is null;
 assert not (public.owner_get_my_public_page() ? 'slug');
 insert into public.owner_plans(owner_id,plan_id) select oid,id from public.plans where code='standard' on conflict(owner_id) do update set plan_id=excluded.plan_id;
 insert into public.owner_plans(owner_id,plan_id) select other,id from public.plans where code='fleet' on conflict(owner_id) do update set plan_id=excluded.plan_id;
 assert public.owner_has_public_page(oid) and not public.owner_has_public_page(other);
 assert public.owner_page_address('island-wheels-2')='That address is taken';
 perform public.owner_save_public_page('Island trips','Local team',array['Anda'],'wheels',true);
 assert public.get_public_owner_page('wheels')->>'vehicles'='1';
 assert public.public_listing_owner(oid)->>'slug'='wheels';
 assert public.get_public_owner_page('wheels')->>'trips' is null;
 assert public.get_public_owner_page('wheels')->>'rating_avg' is null;
 update public.cars set is_active=false where id=oid;
 assert public.get_public_owner_page('wheels')->>'vehicles'='0';
 assert public.public_listing_owner(oid) is null;
 update public.cars set is_active=true where id=oid;
 perform public.owner_save_public_page('Hidden',null,'{}','wheels',false);
 perform set_config('request.jwt.claim.sub',other::text,true);
 assert public.get_public_owner_page('wheels') is null;
 assert public.owner_get_my_public_page()->>'slug'='island-wheels-2';
 perform set_config('request.jwt.claim.sub',oid::text,true);
 begin
   perform public.owner_save_public_page('Call 0912 345 6789',null,'{}','wheels',true);
   raise exception 'contact not blocked';
 exception when raise_exception then assert sqlerrm like 'Please remove phone%'; end;
 begin
   perform public.owner_set_public_page_images(other::text||'/'||gen_random_uuid()||'.webp',null);
   raise exception 'cross-owner image allowed';
 exception when raise_exception then assert sqlerrm='Invalid page images'; end;
 perform public.owner_commit_page('Island trips','Updated',array['Anda'],'wheels',true,null,null,
   (public.owner_get_my_public_page()->>'updated_at')::timestamptz);
 assert public.get_public_owner_page('wheels')->>'about'='Updated';
 perform set_config('request.jwt.claim.sub','',true);
 assert public.get_public_owner_page('wheels')->>'tagline'='Island trips';
 assert not (public.get_public_owner_page('wheels') ?| array['contact_phone','email','payment_qr_path','credits','commission_rate']);
 update public.owners set payment_qr_verified=false where id=oid;
 assert public.get_public_owner_page('wheels')->>'vehicles'='0';
 update public.owners set payment_qr_verified=true where id=oid;
 update public.owner_plans set expires_at=now()-interval '30 days' where owner_id=oid;
 assert public.get_public_owner_page('wheels') is null;
 update public.owner_plans set expires_at=now()+interval '1 day' where owner_id=oid;
 assert public.get_public_owner_page('wheels') is not null;
 update public.owners set is_active=false where id=oid;
 assert public.get_public_owner_page('wheels') is null;
 update public.owners set archived_at=now(),archived_by='81000000-0000-4000-8000-000000000003',active_before_archive=false where id=oid;
 assert public.get_public_owner_page('wheels') is null;
 perform set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000003',true);
 perform public.admin_set_public_page_published(other,false,'Review required');
 assert public.get_public_owner_page('island-wheels-2') is null;
 update public.owner_plans set plan_id=(select id from public.plans where code='starter') where owner_id=other;
 assert not public.owner_has_public_page(other);
 perform public.admin_page_override(other,true);
 assert public.owner_has_public_page(other);
 perform public.admin_set_public_page_published(other,true,'Restored');
 assert exists(select from public.notifications where user_id=other and type='owner_page');
 assert exists(select from public.audit_log where action='admin_page_published');
 delete from public.cars where id=oid;
 delete from public.owners where id=oid;
 assert not exists(select from public.owner_public_pages where owner_id=oid);
 assert strpos(pg_get_functiondef('public.admin_delete_archived_owner(uuid,text)'::regprocedure),'owner-pages')>0;
end $$;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$begin
 assert public.get_public_owner_page('island-wheels-2')->>'business_name'='Island Wheels';
 assert not has_function_privilege('anon','public.owner_get_my_public_page()','execute');
 assert exists(select from public.public_page_index() where slug='island-wheels-2');
end $$;
reset role;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000004',true);
set local role authenticated;
do $$begin
 assert not (public.get_public_owner_page('island-wheels-2') ?| array['profile_id','contact_phone','email','payment_qr_path','credits','commission_rate']);
 begin perform public.owner_get_my_public_page(); raise exception 'customer accessed editor';
 exception when raise_exception then assert sqlerrm='Active owner required'; end;
 begin perform public.owner_save_public_page(null,null,'{}','wheels',true); raise exception 'customer edited page';
 exception when raise_exception then assert sqlerrm='Choose a different address'; end;
end $$;
rollback;
