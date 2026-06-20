-- Phase 1: domain tables that feed the Bloom Weekly (L10) meeting
--   * quarterly_priorities (Rocks)
--   * issues (IDS list)
--   * todos
--   * headlines (customer + employee)
--   * scorecard_metrics + scorecard_scores
--
-- All tables follow Phase-0 conventions:
--   * org_id (multi-tenant)
--   * archived_at (soft delete)
--   * RLS gated through is_org_member()
--   * audit_events written by per-table security-definer triggers

------------------------------------------------------------
-- shared audit trigger function
------------------------------------------------------------
create or replace function public.write_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
  v_org_id uuid;
  v_entity_id uuid;
  v_changes jsonb;
begin
  if (tg_op = 'INSERT') then
    v_action := 'create';
    v_org_id := new.org_id;
    v_entity_id := new.id;
    v_changes := to_jsonb(new);
  elsif (tg_op = 'UPDATE') then
    -- treat archive/unarchive as soft delete/restore for audit clarity
    if (old.archived_at is null and new.archived_at is not null) then
      v_action := 'delete';
    elsif (old.archived_at is not null and new.archived_at is null) then
      v_action := 'restore';
    else
      v_action := 'update';
    end if;
    v_org_id := new.org_id;
    v_entity_id := new.id;
    v_changes := jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new));
  elsif (tg_op = 'DELETE') then
    v_action := 'delete';
    v_org_id := old.org_id;
    v_entity_id := old.id;
    v_changes := to_jsonb(old);
  end if;

  insert into public.audit_events (org_id, actor_user_id, entity_type, entity_id, action, changes)
  values (v_org_id, auth.uid(), tg_argv[0], v_entity_id, v_action, v_changes);

  return coalesce(new, old);
end;
$$;

------------------------------------------------------------
-- quarterly_priorities (Rocks)
------------------------------------------------------------
create type public.rock_status as enum ('on_track', 'off_track', 'done');

create table public.quarterly_priorities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  owner_user_id uuid references auth.users(id),
  title text not null,
  description text,
  status public.rock_status not null default 'on_track',
  -- quarter as text like '2026-Q2' for easy filtering and display
  quarter text not null,
  due_at date,
  is_company_rock boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index quarterly_priorities_org_quarter_idx
  on public.quarterly_priorities(org_id, quarter)
  where archived_at is null;
create index quarterly_priorities_owner_idx
  on public.quarterly_priorities(owner_user_id)
  where archived_at is null;

alter table public.quarterly_priorities enable row level security;

create policy "members read rocks"
  on public.quarterly_priorities for select
  using (public.is_org_member(org_id));

create policy "members write rocks"
  on public.quarterly_priorities for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger quarterly_priorities_touch
  before update on public.quarterly_priorities
  for each row execute function public.touch_updated_at();

create trigger quarterly_priorities_audit
  after insert or update or delete on public.quarterly_priorities
  for each row execute function public.write_audit_event('rock');

------------------------------------------------------------
-- issues (IDS list)
------------------------------------------------------------
create type public.issue_status as enum ('open', 'solved', 'dropped');

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  owner_user_id uuid references auth.users(id),
  title text not null,
  description text,
  status public.issue_status not null default 'open',
  -- short-term (weekly) vs long-term (quarterly) issues list
  is_long_term boolean not null default false,
  priority int not null default 0,
  solved_at timestamptz,
  solution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index issues_org_status_idx
  on public.issues(org_id, status)
  where archived_at is null;
create index issues_owner_idx
  on public.issues(owner_user_id)
  where archived_at is null;

alter table public.issues enable row level security;

create policy "members read issues"
  on public.issues for select
  using (public.is_org_member(org_id));

create policy "members write issues"
  on public.issues for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger issues_touch
  before update on public.issues
  for each row execute function public.touch_updated_at();

create trigger issues_audit
  after insert or update or delete on public.issues
  for each row execute function public.write_audit_event('issue');

------------------------------------------------------------
-- todos
------------------------------------------------------------
create table public.todos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  owner_user_id uuid references auth.users(id),
  title text not null,
  description text,
  due_at date,
  completed_at timestamptz,
  -- L10 to-dos are normally 7-day. carry-over flag surfaces in the meeting view.
  carried_over_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index todos_org_open_idx
  on public.todos(org_id)
  where archived_at is null and completed_at is null;
create index todos_owner_idx
  on public.todos(owner_user_id)
  where archived_at is null;

alter table public.todos enable row level security;

create policy "members read todos"
  on public.todos for select
  using (public.is_org_member(org_id));

create policy "members write todos"
  on public.todos for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger todos_touch
  before update on public.todos
  for each row execute function public.touch_updated_at();

create trigger todos_audit
  after insert or update or delete on public.todos
  for each row execute function public.write_audit_event('todo');

------------------------------------------------------------
-- headlines (good-news items shared in the weekly meeting)
------------------------------------------------------------
create type public.headline_kind as enum ('customer', 'employee');

create table public.headlines (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  author_user_id uuid references auth.users(id),
  kind public.headline_kind not null,
  body text not null,
  -- once read out in a meeting, headlines are typically cleared. keep history via archived_at.
  shared_in_meeting_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index headlines_org_idx
  on public.headlines(org_id)
  where archived_at is null;

alter table public.headlines enable row level security;

create policy "members read headlines"
  on public.headlines for select
  using (public.is_org_member(org_id));

create policy "members write headlines"
  on public.headlines for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger headlines_touch
  before update on public.headlines
  for each row execute function public.touch_updated_at();

create trigger headlines_audit
  after insert or update or delete on public.headlines
  for each row execute function public.write_audit_event('headline');

------------------------------------------------------------
-- scorecard: metrics + weekly scores
------------------------------------------------------------
create type public.scorecard_target_op as enum ('gte', 'lte', 'eq', 'between');

create table public.scorecard_metrics (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  owner_user_id uuid references auth.users(id),
  name text not null,
  unit text,
  target_op public.scorecard_target_op not null default 'gte',
  target_value numeric,
  -- second value used only when target_op = 'between'
  target_value_max numeric,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index scorecard_metrics_org_idx
  on public.scorecard_metrics(org_id, sort_order)
  where archived_at is null;

alter table public.scorecard_metrics enable row level security;

create policy "members read scorecard metrics"
  on public.scorecard_metrics for select
  using (public.is_org_member(org_id));

create policy "members write scorecard metrics"
  on public.scorecard_metrics for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger scorecard_metrics_touch
  before update on public.scorecard_metrics
  for each row execute function public.touch_updated_at();

create trigger scorecard_metrics_audit
  after insert or update or delete on public.scorecard_metrics
  for each row execute function public.write_audit_event('scorecard_metric');

------------------------------------------------------------
create table public.scorecard_scores (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  metric_id uuid not null references public.scorecard_metrics(id) on delete cascade,
  -- week is identified by its Monday (ISO week start)
  week_start date not null,
  value numeric,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (metric_id, week_start)
);

create index scorecard_scores_metric_week_idx
  on public.scorecard_scores(metric_id, week_start desc)
  where archived_at is null;
create index scorecard_scores_org_week_idx
  on public.scorecard_scores(org_id, week_start desc)
  where archived_at is null;

alter table public.scorecard_scores enable row level security;

create policy "members read scorecard scores"
  on public.scorecard_scores for select
  using (public.is_org_member(org_id));

create policy "members write scorecard scores"
  on public.scorecard_scores for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger scorecard_scores_touch
  before update on public.scorecard_scores
  for each row execute function public.touch_updated_at();

create trigger scorecard_scores_audit
  after insert or update or delete on public.scorecard_scores
  for each row execute function public.write_audit_event('scorecard_score');
