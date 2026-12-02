alter table public.owner_applications
  add column if not exists selfie_path text,
  add column if not exists selfie_provided_at timestamptz,
  add column if not exists selfie_reviewed_at timestamptz,
  add column if not exists selfie_reviewed_by uuid references public.profiles(id),
  add column if not exists selfie_deleted_at timestamptz;

create index if not exists owner_applications_selfie_retention_idx
  on public.owner_applications(status,reviewed_at) where selfie_path is not null;

create or replace function public.admin_mark_owner_application_selfie_viewed(p_application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare application public.owner_applications%rowtype;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  update public.owner_applications set selfie_reviewed_at=now(),selfie_reviewed_by=auth.uid()
    where id=p_application_id and selfie_path is not null and selfie_reviewed_at is null
    returning * into application;
  if found then
    perform public.audit_write('application.selfie_viewed','application',application.id::text,
      public.audit_safe_note(application.business_name),'Admin viewed application selfie');
  elsif not exists(select 1 from public.owner_applications where id=p_application_id and selfie_path is not null) then
    raise exception 'Selfie is unavailable.';
  end if;
end;
$$;
revoke all on function public.admin_mark_owner_application_selfie_viewed(uuid) from public,anon;
grant execute on function public.admin_mark_owner_application_selfie_viewed(uuid) to authenticated;

create or replace function public.purge_owner_application_selfie(p_application_id uuid,p_expected_path text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare application public.owner_applications%rowtype;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required.'; end if;
  update public.owner_applications set selfie_path=null,selfie_deleted_at=now(),updated_at=now()
    where id=p_application_id and selfie_path=p_expected_path
      and p_expected_path like p_application_id::text||'/selfie_id/selfie-id.%'
      and status in ('approved','rejected','withdrawn')
      and reviewed_at <= now()-interval '30 days'
    returning * into application;
  if not found then return false; end if;
  perform public.audit_write('application.selfie_deleted','application',application.id::text,
    public.audit_safe_note(application.business_name),'Application selfie deleted');
  return true;
end;
$$;
revoke all on function public.purge_owner_application_selfie(uuid,text) from public,anon,authenticated;
grant execute on function public.purge_owner_application_selfie(uuid,text) to service_role;

-- Older applications may not have a selfie. Keep their approval path behind
-- the same explicit confirmation used for their other missing documents.
create or replace function public.admin_complete_owner_application(
  p_application_id uuid,p_user_id uuid,p_acknowledge_missing_documents boolean default false
) returns void language plpgsql security definer set search_path = '' as $$
declare application public.owner_applications%rowtype; missing text[]; owner_uuid uuid;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  select * into application from public.owner_applications
    where id=p_application_id and status='pending' for update;
  if not found then raise exception 'This application is no longer pending.'; end if;
  missing:=array_remove(array[
    case when coalesce(application.selfie_path,'') !~ '[^[:space:]]' then 'selfie' end,
    case when coalesce(application.license_path,'') !~ '[^[:space:]]' then 'license' end,
    case when coalesce(application.id_path,'') !~ '[^[:space:]]' then 'id' end,
    case when coalesce(application.orcr_path,'') !~ '[^[:space:]]' then 'registration' end
  ],null);
  if cardinality(missing)>0 and p_acknowledge_missing_documents is not true then
    raise exception 'Documents are missing. Confirm that you checked this owner another way.'
      using detail=array_to_string(missing,',');
  end if;
  perform public.complete_owner_application_internal(p_application_id,p_user_id);
  if cardinality(missing)>0 then
    select id into strict owner_uuid from public.owners where profile_id=p_user_id;
    perform public.audit_write('application.approved_missing_documents','application',application.id::text,
      public.audit_safe_note(application.business_name),'Approved with missing documents',
      jsonb_build_object('missing_documents',jsonb_build_object('to',array_to_string(array_remove(array[
        case when 'selfie'=any(missing) then 'Selfie with ID' end,
        case when 'license'=any(missing) then 'Driver''s license' end,
        case when 'id'=any(missing) then 'Valid ID' end,
        case when 'registration'=any(missing) then 'Vehicle registration (OR/CR)' end
      ],null),', ')),'checked_another_way',jsonb_build_object('to','true')),null,
      jsonb_build_object('owner_id',owner_uuid,'owner_email',left(application.email,1)||'***@'||split_part(application.email,'@',2)));
  end if;
end;
$$;
revoke all on function public.admin_complete_owner_application(uuid,uuid,boolean) from public,anon,service_role;
grant execute on function public.admin_complete_owner_application(uuid,uuid,boolean) to authenticated;
