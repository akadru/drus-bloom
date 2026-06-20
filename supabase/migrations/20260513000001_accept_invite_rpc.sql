-- Accept-invite RPC: lets an invited user self-join an org without admin RLS bypass.
-- Returns the org_id on success, NULL on any failure (expired, archived, already
-- accepted, email mismatch, etc).

create or replace function public.accept_invite(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.invites%rowtype;
  v_email text;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return null;
  end if;

  select * into v_invite
  from public.invites
  where token = invite_token
    and archived_at is null
    and accepted_at is null
    and expires_at > now()
  limit 1;

  if not found then
    return null;
  end if;

  -- Verify the invite email matches the calling user's profile email.
  select email into v_email from public.profiles where user_id = v_user_id;
  if v_email is null or lower(v_email) <> lower(v_invite.email) then
    return null;
  end if;

  -- Create membership if one doesn't already exist (covers the "user reaccepts" edge case).
  insert into public.memberships (org_id, user_id, role)
  values (v_invite.org_id, v_user_id, v_invite.role)
  on conflict (org_id, user_id) do update
    set archived_at = null,
        role = excluded.role;

  -- Mark the invite accepted so admins see it leave the pending list.
  update public.invites
  set accepted_at = now()
  where id = v_invite.id;

  return v_invite.org_id;
end;
$$;

revoke all on function public.accept_invite(text) from public;
grant execute on function public.accept_invite(text) to authenticated;
