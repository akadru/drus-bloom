-- Lets any authenticated user spin up a new organization with themselves as admin.
-- Wraps the insert in a security-definer function so it bypasses RLS on
-- organizations (which has no insert policy).

create or replace function public.create_org(org_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_user_id uuid := auth.uid();
  v_name text := trim(org_name);
begin
  if v_user_id is null then
    return null;
  end if;
  if v_name = '' or v_name is null then
    return null;
  end if;

  insert into public.organizations (name)
  values (v_name)
  returning id into v_org_id;

  insert into public.memberships (org_id, user_id, role)
  values (v_org_id, v_user_id, 'admin');

  return v_org_id;
end;
$$;

revoke all on function public.create_org(text) from public;
grant execute on function public.create_org(text) to authenticated;
