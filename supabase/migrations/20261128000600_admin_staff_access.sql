create function public.set_staff_access(p_profile_id uuid, p_role public.staff_role, p_active boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_admin public.profiles;
  v_profile public.profiles;
begin
  v_admin := private.require_staff(array['ADMIN']::public.staff_role[]);
  if p_role is null or p_active is null or p_role = 'ADMIN' then
    raise exception using errcode = '22023', message = 'invalid_staff_access';
  end if;
  select * into v_profile from public.profiles
  where store_id = v_admin.store_id and id = p_profile_id and role in ('HELPER', 'BILLER')
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'manageable_staff_not_found';
  end if;
  if v_profile.role = p_role and v_profile.active = p_active then return; end if;

  update public.profiles set role = p_role, active = p_active
  where store_id = v_admin.store_id and id = v_profile.id;
  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
  values (v_admin.store_id, v_admin.id, 'SET_STAFF_ACCESS', 'PROFILE', v_profile.id,
    jsonb_build_object('previous_role', v_profile.role, 'previous_active', v_profile.active, 'role', p_role, 'active', p_active));
end;
$$;

revoke all on function public.set_staff_access(uuid, public.staff_role, boolean) from public, anon, authenticated;
grant execute on function public.set_staff_access(uuid, public.staff_role, boolean) to authenticated;
