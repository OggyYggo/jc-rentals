-- Keep the existing owner, plan, vehicle, and payment setup inside the reviewed operation.
alter function public.admin_complete_owner_application(uuid, uuid)
  rename to complete_owner_application_internal;
revoke all on function public.complete_owner_application_internal(uuid, uuid)
  from public, anon, authenticated, service_role;

create function public.admin_complete_owner_application(
  p_application_id uuid, p_user_id uuid, p_acknowledge_missing_documents boolean default false
) returns void language plpgsql security definer set search_path = '' as $$
declare
  application public.owner_applications%rowtype;
  missing text[];
  owner_uuid uuid;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  select * into application from public.owner_applications
    where id = p_application_id and status = 'pending' for update;
  if not found then raise exception 'This application is no longer pending.'; end if;

  missing := array_remove(array[
    case when coalesce(application.license_path, '') !~ '[^[:space:]]' then 'license' end,
    case when coalesce(application.id_path, '') !~ '[^[:space:]]' then 'id' end,
    case when coalesce(application.orcr_path, '') !~ '[^[:space:]]' then 'registration' end
  ], null);
  if cardinality(missing) > 0 and p_acknowledge_missing_documents is not true then
    raise exception 'Documents are missing. Confirm that you checked this owner another way.'
      using detail = array_to_string(missing, ',');
  end if;

  perform public.complete_owner_application_internal(p_application_id, p_user_id);

  if cardinality(missing) > 0 then
    select id into strict owner_uuid from public.owners where profile_id = p_user_id;
    perform public.audit_write(
      'application.approved_missing_documents', 'application', application.id::text,
      public.audit_safe_note(application.business_name), 'Approved with missing documents',
      jsonb_build_object(
        'missing_documents', jsonb_build_object('to', array_to_string(array_remove(array[
          case when 'license' = any(missing) then 'Driver’s license' end,
          case when 'id' = any(missing) then 'Valid ID' end,
          case when 'registration' = any(missing) then 'Vehicle registration (OR/CR)' end
        ], null), ', ')),
        'checked_another_way', jsonb_build_object('to', 'true')
      ), null,
      jsonb_build_object('owner_id', owner_uuid, 'owner_email', left(application.email, 1) || '***@' || split_part(application.email, '@', 2))
    );
  end if;
end;
$$;

revoke all on function public.admin_complete_owner_application(uuid, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.admin_complete_owner_application(uuid, uuid, boolean) to authenticated;
