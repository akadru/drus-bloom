-- Essential 2 follow-on: Quarterly 1:1 cycles + Right Person Right Seat (RPRS)

------------------------------------------------------------
-- 1. one_on_one_cycles
------------------------------------------------------------
create type public.one_on_one_status as enum ('open', 'closed');

create table public.one_on_one_cycles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  quarter_start date not null,
  due_date date not null,
  self_eval_enabled boolean not null default true,
  manager_questionnaire_enabled boolean not null default true,
  email_notify boolean not null default false,
  status public.one_on_one_status not null default 'open',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index one_on_one_cycles_org_idx
  on public.one_on_one_cycles(org_id, quarter_start desc)
  where archived_at is null;

alter table public.one_on_one_cycles enable row level security;

create policy "members read one_on_one_cycles"
  on public.one_on_one_cycles for select
  using (public.is_org_member(org_id));

create policy "members write one_on_one_cycles"
  on public.one_on_one_cycles for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger one_on_one_cycles_touch
  before update on public.one_on_one_cycles
  for each row execute function public.touch_updated_at();

create trigger one_on_one_cycles_audit
  after insert or update or delete on public.one_on_one_cycles
  for each row execute function public.write_audit_event('one_on_one_cycle');

------------------------------------------------------------
-- 2. one_on_one_sessions (one row per reviewer-reviewee pair in a cycle)
------------------------------------------------------------
create type public.one_on_one_session_status as enum ('pending', 'in_progress', 'completed');

create table public.one_on_one_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  cycle_id uuid not null references public.one_on_one_cycles(id) on delete cascade,
  reviewer_user_id uuid references auth.users(id) on delete set null,
  reviewee_user_id uuid not null references auth.users(id) on delete cascade,
  status public.one_on_one_session_status not null default 'pending',
  self_eval_notes text,
  manager_notes text,
  shared_notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (cycle_id, reviewee_user_id)
);

create index one_on_one_sessions_cycle_idx
  on public.one_on_one_sessions(cycle_id, status)
  where archived_at is null;
create index one_on_one_sessions_reviewee_idx
  on public.one_on_one_sessions(reviewee_user_id)
  where archived_at is null;

alter table public.one_on_one_sessions enable row level security;

create policy "members read one_on_one_sessions"
  on public.one_on_one_sessions for select
  using (public.is_org_member(org_id));

-- write policy: the reviewer, the reviewee, or an admin can update.
create policy "participants write one_on_one_sessions"
  on public.one_on_one_sessions for all
  using (
    public.is_org_member(org_id)
    and (
      reviewer_user_id = auth.uid()
      or reviewee_user_id = auth.uid()
      or public.is_org_admin(org_id)
    )
  )
  with check (
    public.is_org_member(org_id)
    and (
      reviewer_user_id = auth.uid()
      or reviewee_user_id = auth.uid()
      or public.is_org_admin(org_id)
    )
  );

create trigger one_on_one_sessions_touch
  before update on public.one_on_one_sessions
  for each row execute function public.touch_updated_at();

create trigger one_on_one_sessions_audit
  after insert or update or delete on public.one_on_one_sessions
  for each row execute function public.write_audit_event('one_on_one_session');

------------------------------------------------------------
-- 3. rprs_assessments — Right Person Right Seat
------------------------------------------------------------
create type public.rprs_rating as enum ('plus', 'check', 'minus');

create table public.rprs_assessments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  person_user_id uuid not null references auth.users(id) on delete cascade,
  seat_id uuid references public.seats(id) on delete set null,
  assessor_user_id uuid references auth.users(id) on delete set null,
  assessment_date date not null default current_date,
  -- core-value ratings as jsonb: { "<core_value_id>": "plus" | "check" | "minus" }
  value_ratings jsonb not null default '{}'::jsonb,
  gwc_get boolean,
  gwc_want boolean,
  gwc_capacity boolean,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index rprs_assessments_org_idx
  on public.rprs_assessments(org_id, person_user_id, assessment_date desc)
  where archived_at is null;
create index rprs_assessments_person_idx
  on public.rprs_assessments(person_user_id, assessment_date desc)
  where archived_at is null;

alter table public.rprs_assessments enable row level security;

create policy "members read rprs"
  on public.rprs_assessments for select
  using (public.is_org_member(org_id));

create policy "admins or assessor write rprs"
  on public.rprs_assessments for all
  using (
    public.is_org_member(org_id)
    and (assessor_user_id = auth.uid() or public.is_org_admin(org_id))
  )
  with check (
    public.is_org_member(org_id)
    and (assessor_user_id = auth.uid() or public.is_org_admin(org_id))
  );

create trigger rprs_assessments_touch
  before update on public.rprs_assessments
  for each row execute function public.touch_updated_at();

create trigger rprs_assessments_audit
  after insert or update or delete on public.rprs_assessments
  for each row execute function public.write_audit_event('rprs_assessment');
