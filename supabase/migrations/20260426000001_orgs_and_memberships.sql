-- Phase 0: organizations, memberships, invites
-- Conventions:
--   * every domain table carries org_id (multi-tenant from day one)
--   * every domain table carries archived_at (soft delete)
--   * RLS is enabled on every table; access is gated through memberships

create extension if not exists "pgcrypto";

------------------------------------------------------------
-- organizations
------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

alter table public.organizations enable row level security;

------------------------------------------------------------
-- memberships
------------------------------------------------------------
create type public.membership_role as enum ('admin', 'member');

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.membership_role not null default 'member',
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (org_id, user_id)
);

create index memberships_user_idx on public.memberships(user_id) where archived_at is null;
create index memberships_org_idx on public.memberships(org_id) where archived_at is null;

alter table public.memberships enable row level security;

------------------------------------------------------------
-- invites
------------------------------------------------------------
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role public.membership_role not null default 'member',
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  archived_at timestamptz
);

create index invites_org_idx on public.invites(org_id) where archived_at is null;
create index invites_email_idx on public.invites(lower(email)) where archived_at is null;

alter table public.invites enable row level security;

------------------------------------------------------------
-- helper: is the calling user a member of org?
------------------------------------------------------------
create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = target_org
      and m.user_id = auth.uid()
      and m.archived_at is null
  );
$$;

create or replace function public.is_org_admin(target_org uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = target_org
      and m.user_id = auth.uid()
      and m.role = 'admin'
      and m.archived_at is null
  );
$$;

------------------------------------------------------------
-- RLS policies
------------------------------------------------------------

-- organizations: members can read; only admins can update/archive.
create policy "members can read their orgs"
  on public.organizations for select
  using (public.is_org_member(id));

create policy "admins can update their orgs"
  on public.organizations for update
  using (public.is_org_admin(id))
  with check (public.is_org_admin(id));

-- memberships: members can read all rows for their orgs; admins can write.
create policy "members can read org memberships"
  on public.memberships for select
  using (public.is_org_member(org_id));

create policy "admins manage memberships"
  on public.memberships for all
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id));

-- invites: admins only.
create policy "admins manage invites"
  on public.invites for all
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id));
