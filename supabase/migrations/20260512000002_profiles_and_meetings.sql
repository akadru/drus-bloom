-- Profiles (so we can show member names/emails in pickers without exposing auth.users)
-- + Meetings history (snapshot of each Bloom Weekly run)

------------------------------------------------------------
-- profiles: one row per auth user, kept in sync via trigger
------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- members can read profiles of anyone they share an org with.
create policy "members read shared-org profiles"
  on public.profiles for select
  using (
    exists (
      select 1
      from public.memberships me
      join public.memberships them on them.org_id = me.org_id
      where me.user_id = auth.uid()
        and me.archived_at is null
        and them.archived_at is null
        and them.user_id = profiles.user_id
    )
    or user_id = auth.uid()
  );

create policy "users update own profile"
  on public.profiles for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Trigger: when an auth user is created, insert a profile row.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  )
  on conflict (user_id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for existing users.
insert into public.profiles (user_id, email, display_name)
select id, email, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1))
from auth.users
on conflict (user_id) do nothing;

------------------------------------------------------------
-- meetings: one row per Bloom Weekly session
------------------------------------------------------------
create type public.meeting_kind as enum ('bloom_weekly', 'bloom_quarterly', 'bloom_annual');

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind public.meeting_kind not null default 'bloom_weekly',
  started_at timestamptz not null,
  ended_at timestamptz,
  -- snapshot of stats at Conclude (issues_solved, rocks_off_track, todos_open, etc.)
  stats jsonb not null default '{}'::jsonb,
  -- list of attendee user_ids (from Realtime presence at Conclude)
  attendee_user_ids uuid[] not null default '{}',
  -- cascading messages or facilitator notes
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index meetings_org_started_idx
  on public.meetings(org_id, started_at desc)
  where archived_at is null;

alter table public.meetings enable row level security;

create policy "members read meetings"
  on public.meetings for select
  using (public.is_org_member(org_id));

create policy "members write meetings"
  on public.meetings for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger meetings_touch
  before update on public.meetings
  for each row execute function public.touch_updated_at();

create trigger meetings_audit
  after insert or update or delete on public.meetings
  for each row execute function public.write_audit_event('meeting');

------------------------------------------------------------
-- meeting_ratings: one row per attendee per meeting
------------------------------------------------------------
create table public.meeting_ratings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating int not null check (rating between 1 and 10),
  comment text,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (meeting_id, user_id)
);

create index meeting_ratings_meeting_idx on public.meeting_ratings(meeting_id);

alter table public.meeting_ratings enable row level security;

create policy "members read meeting ratings"
  on public.meeting_ratings for select
  using (public.is_org_member(org_id));

create policy "users write own meeting ratings"
  on public.meeting_ratings for all
  using (user_id = auth.uid() and public.is_org_member(org_id))
  with check (user_id = auth.uid() and public.is_org_member(org_id));
