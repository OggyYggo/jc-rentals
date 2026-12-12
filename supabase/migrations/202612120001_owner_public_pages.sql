alter table public.plans add column has_public_page boolean not null default false;
alter table public.owner_plans add column public_page_override boolean;
update public.plans set has_public_page=true where code in ('standard','fleet','custom');
update public.plans set features=features || '["Your own public page"]'::jsonb
 where code in ('standard','fleet') and not features ? 'Your own public page';

-- Split the caller guard from the existing calculation without changing its public signature.
do $$
declare src text := pg_get_functiondef('public.owner_effective_plan(uuid)'::regprocedure);
 guard text := 'if not(public.is_admin() or exists(select 1 from public.owners where id=p_owner and profile_id=auth.uid())) then return; end if;';
begin
 if strpos(src,guard)=0 then raise exception 'Unexpected effective plan definition'; end if;
 execute replace(replace(src,'public.owner_effective_plan','private.page_effective_plan'),guard,'');
end $$;
alter function private.page_effective_plan(uuid) set search_path='';
revoke all on function private.page_effective_plan(uuid) from public,anon,authenticated;
create or replace function public.owner_effective_plan(p_owner uuid)
returns table(plan_id uuid,plan_code text,max_cars int,commission numeric,expires_at timestamptz,expired boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if public.is_admin() or exists(select from public.owners where id=p_owner and profile_id=auth.uid()) then
   return query select * from private.page_effective_plan(p_owner);
 end if;
end $$;

create function private.page_allowed(p_owner uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from private.page_effective_plan(p_owner) e join public.plans p on p.id=e.plan_id
 left join public.owner_plans op on op.owner_id=p_owner where p.has_public_page or op.public_page_override)
$$;
create function public.owner_has_public_page(p_owner uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.owners where id=p_owner and (profile_id=auth.uid() or public.is_admin())) and private.page_allowed(p_owner)
$$;

create function private.contains_contact_details(body text, strict_page boolean default false)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(body ~* '(https?://|www\.|[[:alnum:]-]+\.[[:alpha:]]{2,}(/|\b))'
 or body ~ '(\+?63|0)9[0-9]{2}[ -]?[0-9]{3}[ -]?[0-9]{4}'
 or (strict_page and (body ~* '(@|[[:alnum:]-]+\.[[:alpha:]]{2,}|[[:alpha:]]+://|\+63|(^|[^0-9])09[0-9])'
 or body ~ '[0-9]([[:space:]().+-]*[0-9]){6}')),false)
$$;
-- Patch only the original predicate and bucket list. Abort on upstream drift.
do $$
declare msg text:=pg_get_functiondef('public.send_booking_message(uuid,text,uuid,text)'::regprocedure);
 pred text:=$pred$(p_body ~* '(https?://|www\.|[[:alnum:]-]+\.[[:alpha:]]{2,}(/|\b))' or p_body ~ '(\+?63|0)9[0-9]{2}[ -]?[0-9]{3}[ -]?[0-9]{4}')$pred$;
 del text:=pg_get_functiondef('public.admin_delete_archived_owner(uuid,text)'::regprocedure);
 buckets text:=$b$'owner-qr', 'topup-proofs'$b$;
begin
 if strpos(msg,pred)=0 or strpos(del,buckets)=0 then raise exception 'Unexpected message or deletion definition'; end if;
 execute replace(msg,pred,'private.contains_contact_details(p_body)');
 execute replace(del,buckets,buckets||', ''owner-pages''');
end $$;

create function private.valid_page_slug(s text) returns boolean language sql immutable set search_path='' as $$
 select length(s) between 3 and 30 and s ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and s not like 'kb-%'
 and s <> all(string_to_array('admin owner owners cars car apply auth account api o p c pricing contact terms privacy login signup help support staff agent agents receipt offline notifications for-owners owner-setup admin-setup manifest sw robots sitemap kuyog kuyogbohol bohol null undefined',' '))
 and not private.contains_contact_details(s,true)
$$;
create function private.valid_page_areas(a text[]) returns boolean language sql immutable set search_path='' as $$
 select cardinality(a)<=8 and coalesce(array_ndims(a),1)=1 and not exists(
 select from unnest(a) x where x is null or length(btrim(x)) not between 2 and 30 or length(x)>30 or private.contains_contact_details(x,true))
$$;
create table public.owner_public_pages(
 owner_id uuid primary key references public.owners(id) on delete cascade,
 slug text unique not null check(private.valid_page_slug(slug)),
 tagline text check(length(tagline)<=60 and not private.contains_contact_details(tagline,true)),
 about text check(length(about)<=300 and not private.contains_contact_details(about,true)),
 pickup_areas text[] not null default '{}' check(private.valid_page_areas(pickup_areas)),
 avatar_path text, cover_path text, is_published boolean not null default true,
 show_plan_chip boolean not null default false, moderated boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.owner_public_pages enable row level security;
revoke all on public.owner_public_pages from public,anon,authenticated;

create function private.ensure_page(oid uuid) returns void language plpgsql security definer set search_path='' as $$
declare base text; candidate text; n int:=1;
begin
 if not private.page_allowed(oid) then return; end if;
 select trim(both '-' from left(regexp_replace(lower(business_name),'[^a-z0-9]+','-','g'),30)) into base from public.owners where id=oid;
 if not coalesce(private.valid_page_slug(base),false) then base:='local-rentals'; end if;
 candidate:=base;
 loop
   insert into public.owner_public_pages(owner_id,slug) values(oid,candidate) on conflict do nothing;
   exit when found or exists(select from public.owner_public_pages where owner_id=oid);
   n:=n+1;
   candidate:=rtrim(left(base,29-length(n::text)),'-')||'-'||n;
   if not private.valid_page_slug(candidate) then base:='local-rentals'; candidate:=base||'-'||n; end if;
 end loop;
end $$;
create function private.setup_owner_page() returns trigger language plpgsql security definer set search_path='' as $$
begin perform private.ensure_page(new.owner_id); return new; end $$;
create trigger setup_owner_page after insert or update of plan_id,expires_at,public_page_override on public.owner_plans
 for each row execute function private.setup_owner_page();
select private.ensure_page(owner_id) from public.owner_plans;

create function private.page_owner() returns uuid language sql stable security definer set search_path='' as $$
 select id from public.owners where profile_id=auth.uid() and exists(select from public.profiles where id=auth.uid() and role='owner') and is_active and archived_at is null
$$;
create function public.owner_get_my_public_page() returns jsonb language plpgsql security definer set search_path='' as $$
declare oid uuid:=private.page_owner(); allowed boolean:=private.page_allowed(oid);
begin
 if oid is null then raise exception 'Active owner required'; end if;
 if allowed and not exists(select from public.owner_public_pages where owner_id=oid) then perform private.ensure_page(oid); end if;
 return (select jsonb_build_object('entitled',allowed,'lapsed',p.owner_id is not null and not allowed,
 'business_name',o.business_name,'vehicles',(select count(*) from public.cars where owner_id=oid and is_active and public.owner_can_accept(oid)))
 || case when allowed then to_jsonb(p) else '{}'::jsonb end from public.owners o left join public.owner_public_pages p on p.owner_id=o.id where o.id=oid);
end $$;
create function public.owner_page_address(p_slug text) returns text language sql stable security definer set search_path='' as $$
 select case when not private.page_allowed(private.page_owner()) or not private.valid_page_slug(p_slug) then 'Choose a different address'
 when exists(select from public.owner_public_pages where slug=p_slug and owner_id<>private.page_owner()) then 'That address is taken' else 'Available' end
$$;
create function public.owner_save_public_page(p_tagline text,p_about text,p_pickup_areas text[],p_slug text,p_is_published boolean)
returns void language plpgsql security definer set search_path='' as $$
declare oid uuid:=private.page_owner(); msg text:=public.owner_page_address(p_slug);
begin
 if msg<>'Available' then raise exception '%',msg; end if;
 if private.contains_contact_details(p_tagline,true) or private.contains_contact_details(p_about,true)
 or exists(select from unnest(p_pickup_areas) a where private.contains_contact_details(a,true)) then
 raise exception 'Please remove phone numbers and links. Customers book on Kuyog Bohol.'; end if;
 update public.owner_public_pages set slug=p_slug,tagline=nullif(p_tagline,''),about=nullif(p_about,''),pickup_areas=p_pickup_areas,
 is_published=p_is_published,updated_at=now() where owner_id=oid and not (moderated and p_is_published);
 if not found then raise exception 'Page unavailable or hidden by an administrator'; end if;
 perform public.audit_write('owner_page_updated','owner',oid::text,p_slug,'Owner updated public page');
exception when unique_violation then raise exception 'That address is taken';
 when check_violation then raise exception 'Check the field lengths and pickup areas.';
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('owner-pages','owner-pages',true,3145728,array['image/webp','image/png','image/jpeg']);
-- Only server-processed objects may be attached to the page. Direct owner uploads are staged separately.
create policy "Owner page staging" on storage.objects for insert to authenticated
 with check(bucket_id='owner-pages' and name like private.page_owner()::text||'/staging/%' and public.owner_has_public_page(private.page_owner()));
create policy "Owner page staging cleanup" on storage.objects for delete to authenticated
 using(bucket_id='owner-pages' and name like private.page_owner()::text||'/staging/%');
create function public.owner_set_public_page_images(p_avatar_path text,p_cover_path text)
returns void language plpgsql security definer set search_path='' as $$
declare oid uuid:=private.page_owner();
begin
 if not private.page_allowed(oid) or exists(select from unnest(array[p_avatar_path,p_cover_path]) x where x is not null
 and (x !~ ('^'||oid||'/[a-f0-9-]{36}\.webp$') or not exists(select from storage.objects where bucket_id='owner-pages' and name=x)))
 then raise exception 'Invalid page images'; end if;
 update public.owner_public_pages set avatar_path=p_avatar_path,cover_path=p_cover_path,updated_at=now() where owner_id=oid;
 if not found then raise exception 'Page unavailable'; end if;
end $$;

create view private.live_pages as
 select p.*,case when private.contains_contact_details(o.business_name,true) then 'Local rentals' else o.business_name end business_name,
 date_trunc('month',o.created_at) joined,o.rating_count,o.rating_avg
 from public.owner_public_pages p join public.owners o on o.id=p.owner_id
 where p.is_published and not p.moderated and o.is_active and o.archived_at is null and private.page_allowed(o.id);

revoke all on private.live_pages from public,anon,authenticated;

create function public.public_page_index() returns table(slug text,updated_at timestamptz)
language sql stable security definer set search_path='' as $$ select l.slug,l.updated_at from private.live_pages l order by l.slug $$;

create function public.get_public_owner_page(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('owner_id',p.owner_id,'business_name',business_name,'slug',slug,'tagline',tagline,'about',about,
 'avatar_path',avatar_path,'cover_path',cover_path,'pickup_areas',pickup_areas,'joined',joined,'verified',false,
 'plan',case when show_plan_chip then (select name from private.page_effective_plan(p.owner_id) e join public.plans l on l.id=e.plan_id) end,
 'rating_count',rating_count,'rating_avg',case when rating_count>=3 then rating_avg end,
 'vehicles',(select count(*) from public.cars c where c.owner_id=p.owner_id and c.is_active and public.owner_can_accept(c.owner_id)),
 'trips',(select count(*) from public.bookings b where b.owner_id=p.owner_id and status='completed' having count(*)>=5),
 'reviews',(select coalesce(jsonb_agg(r),'[]') from (
 select id,rating,owner_rating,tags,reviewer_name,trip_month,
 case when not private.contains_contact_details(comment,true) then comment end as comment
 from public.public_reviews v where v.owner_id=p.owner_id order by created_at desc,id limit 4) r))
 from private.live_pages p where slug=p_slug
$$;
create function public.public_listing_owner(p_car uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('business_name',case when private.contains_contact_details(o.business_name,true) then 'Local rentals' else o.business_name end,
 'slug',p.slug,'avatar_path',p.avatar_path,'pickup_areas',p.pickup_areas,
 'vehicles',(select count(*) from public.cars where owner_id=c.owner_id and is_active))
 from public.cars c join public.owners o on o.id=c.owner_id left join private.live_pages p on p.owner_id=o.id
 where c.id=p_car and c.is_active and public.owner_can_accept(c.owner_id) and o.archived_at is null
$$;
create function public.page_agent_rates(p_slug text,p_ref uuid)
returns table(car_id uuid,mode public.rental_mode,daily_rate numeric) language sql stable security definer set search_path='' as $$
 select c.id,r.mode,q.daily_rate from private.live_pages p join public.cars c on c.owner_id=p.owner_id
 join public.car_rates r on r.car_id=c.id cross join lateral public.agent_listing_quote(p_ref,c.id,r.mode) q
 where p.slug=p_slug and c.is_active and public.owner_can_accept(c.owner_id)
$$;

create function public.admin_page_state(p_owner uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',p.slug,'published',p.is_published,'moderated',p.moderated,'allowed',private.page_allowed(o.id),'enabled',op.public_page_override)
 from public.owners o left join public.owner_public_pages p on p.owner_id=o.id left join public.owner_plans op on op.owner_id=o.id
 where o.id=p_owner and public.is_admin()
$$;
create function public.admin_set_public_page_published(p_owner uuid,p_published boolean,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true or coalesce(length(trim(p_reason)),0)=0 then raise exception 'Administrator and reason required'; end if;
 update public.owner_public_pages set is_published=p_published,moderated=not p_published,updated_at=now() where owner_id=p_owner and (not p_published or moderated);
 if not found then raise exception 'Missing page'; end if;
 perform public.audit_write('admin_page_published','owner',p_owner::text,'Public page',case when p_published then 'Page restored' else 'Page unpublished' end,'{}',p_reason);
 perform public.notify((select profile_id from public.owners where id=p_owner),'owner_page',case when p_published then 'Public page restored' else 'Public page hidden' end,p_reason,'/owner/public-page');
end $$;
create function public.admin_page_override(p_owner uuid,p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise exception 'Administrator required'; end if;
 insert into public.owner_plans(owner_id,plan_id,public_page_override) select p_owner,id,nullif(p_enabled,false) from public.plans where code='starter'
 on conflict(owner_id) do update set public_page_override=excluded.public_page_override;
 perform public.audit_write('admin_page_override','owner',p_owner::text,'Public page','Page entitlement updated','{}',null,jsonb_build_object('enabled',p_enabled));
 perform public.notify((select profile_id from public.owners where id=p_owner),'owner_page','Public page access updated',case when p_enabled then 'Your public page is enabled.' else 'Your plan now determines page access.' end,'/owner/public-page');
end $$;
revoke all on function private.page_allowed(uuid),
 public.owner_has_public_page(uuid),
 private.contains_contact_details(text,boolean),
 private.valid_page_slug(text),
 private.valid_page_areas(text[]),
 private.ensure_page(uuid),
 private.setup_owner_page(),
 private.page_owner(),
 public.owner_get_my_public_page(),
 public.owner_page_address(text),
 public.owner_save_public_page(text,text,text[],text,boolean),
 public.owner_set_public_page_images(text,text),
 public.public_page_index(),
 public.get_public_owner_page(text),
 public.public_listing_owner(uuid),
 public.page_agent_rates(text,uuid),
 public.admin_page_state(uuid),
 public.admin_set_public_page_published(uuid,boolean,text),
 public.admin_page_override(uuid,boolean) from public,anon,authenticated;
grant execute on function public.owner_has_public_page(uuid),
 private.page_owner(),
 public.owner_get_my_public_page(),
 public.owner_page_address(text),
 public.owner_save_public_page(text,text,text[],text,boolean),
 public.owner_set_public_page_images(text,text),
 public.public_page_index(),
 public.get_public_owner_page(text),
 public.public_listing_owner(uuid),
 public.page_agent_rates(text,uuid),
 public.admin_page_state(uuid),
 public.admin_set_public_page_published(uuid,boolean,text),
 public.admin_page_override(uuid,boolean) to authenticated;
grant execute on function public.get_public_owner_page(text),public.public_listing_owner(uuid),public.page_agent_rates(text,uuid),public.public_page_index() to anon;

-- An editor submission commits the text and both processed images together.
create function public.owner_commit_page(p_tagline text,p_about text,p_pickup_areas text[],p_slug text,p_is_published boolean,
 p_avatar_path text,p_cover_path text,p_version timestamptz)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.owner_public_pages where owner_id=private.page_owner() and updated_at=p_version for update;
 if not found then raise exception 'Page changed. Reload before saving.'; end if;
 perform public.owner_save_public_page(p_tagline,p_about,p_pickup_areas,p_slug,p_is_published);
 perform public.owner_set_public_page_images(p_avatar_path,p_cover_path);
end $$;
revoke all on function public.owner_commit_page(text,text,text[],text,boolean,text,text,timestamptz) from public,anon;
grant execute on function public.owner_commit_page(text,text,text[],text,boolean,text,text,timestamptz) to authenticated;
