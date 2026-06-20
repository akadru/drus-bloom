-- Home dashboard prerequisites:
--   * core_values (org-wide, surfaces on Growth Plan + Home)
--   * private_notes (per-user, only author sees them)
--   * cadence + scope on scorecard_metrics (supports Daily/Weekly/Monthly/Quarterly KPI tabs)
--   * rename scorecard_scores.week_start → period_start (cadence-agnostic)

------------------------------------------------------------
-- 1. core_values
------------------------------------------------------------
create table public.core_values (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index core_values_org_idx on public.core_values(org_id, sort_order)
  where archived_at is null;

alter table public.core_values enable row level security;

create policy "members read core values"
  on public.core_values for select
  using (public.is_org_member(org_id));

create policy "members write core values"
  on public.core_values for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger core_values_touch
  before update on public.core_values
  for each row execute function public.touch_updated_at();

create trigger core_values_audit
  after insert or update or delete on public.core_values
  for each row execute function public.write_audit_event('core_value');

------------------------------------------------------------
-- 2. private_notes (truly private: only author reads/writes)
------------------------------------------------------------
create table public.private_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index private_notes_user_idx
  on public.private_notes(user_id, pinned desc, updated_at desc)
  where archived_at is null;

alter table public.private_notes enable row level security;

-- Only the author can see/write their notes (within an org they belong to).
-- Admins cannot read private notes.
create policy "users read own notes"
  on public.private_notes for select
  using (user_id = auth.uid() and public.is_org_member(org_id));

create policy "users write own notes"
  on public.private_notes for all
  using (user_id = auth.uid() and public.is_org_member(org_id))
  with check (user_id = auth.uid() and public.is_org_member(org_id));

create trigger private_notes_touch
  before update on public.private_notes
  for each row execute function public.touch_updated_at();

-- No audit trigger: writing audit_events for private notes would leak content to org admins.

------------------------------------------------------------
-- 3. scorecard cadence + scope
------------------------------------------------------------
create type public.scorecard_cadence as enum ('daily', 'weekly', 'monthly', 'quarterly');
create type public.scorecard_scope as enum ('personal', 'team', 'org');

alter table public.scorecard_metrics
  add column cadence public.scorecard_cadence not null default 'weekly',
  add column scope public.scorecard_scope not null default 'org';

------------------------------------------------------------
-- 4. scorecard_scores: week_start → period_start
------------------------------------------------------------
alter table public.scorecard_scores rename column week_start to period_start;
alter index public.scorecard_scores_metric_week_idx rename to scorecard_scores_metric_period_idx;
alter index public.scorecard_scores_org_week_idx rename to scorecard_scores_org_period_idx;
