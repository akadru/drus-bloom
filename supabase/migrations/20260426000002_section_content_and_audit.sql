-- Section content (one editable text body per (org, section_key)).
-- Powers the "edit text on every section in the site map" feature.

create table public.section_content (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  section_key text not null,
  body text not null default '',
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (org_id, section_key)
);

create index section_content_org_idx on public.section_content(org_id) where archived_at is null;

alter table public.section_content enable row level security;

create policy "members read section content"
  on public.section_content for select
  using (public.is_org_member(org_id));

create policy "members write section content"
  on public.section_content for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

-- Auto-update updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger section_content_touch
  before update on public.section_content
  for each row execute function public.touch_updated_at();

------------------------------------------------------------
-- Audit log (per spec — "who changed what" on Rocks/Issues/etc.)
------------------------------------------------------------
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_user_id uuid references auth.users(id),
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('create','update','delete','restore')),
  changes jsonb,
  created_at timestamptz not null default now()
);

create index audit_events_org_idx on public.audit_events(org_id, created_at desc);
create index audit_events_entity_idx on public.audit_events(entity_type, entity_id, created_at desc);

alter table public.audit_events enable row level security;

create policy "members read audit"
  on public.audit_events for select
  using (public.is_org_member(org_id));

-- writes happen via security-definer triggers on each domain table
-- (added per-table when those tables are introduced)
