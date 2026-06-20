-- Essential 7 — Process Library. Document the team's SOPs as numbered steps.

------------------------------------------------------------
-- processes
------------------------------------------------------------
create table public.processes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  owner_user_id uuid references auth.users(id) on delete set null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index processes_org_idx
  on public.processes(org_id, sort_order)
  where archived_at is null;

alter table public.processes enable row level security;

create policy "members read processes"
  on public.processes for select
  using (public.is_org_member(org_id));

create policy "members write processes"
  on public.processes for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger processes_touch
  before update on public.processes
  for each row execute function public.touch_updated_at();

create trigger processes_audit
  after insert or update or delete on public.processes
  for each row execute function public.write_audit_event('process');

------------------------------------------------------------
-- process_steps
------------------------------------------------------------
create table public.process_steps (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  process_id uuid not null references public.processes(id) on delete cascade,
  title text not null,
  body text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index process_steps_process_idx
  on public.process_steps(process_id, position)
  where archived_at is null;

alter table public.process_steps enable row level security;

create policy "members read process_steps"
  on public.process_steps for select
  using (public.is_org_member(org_id));

create policy "members write process_steps"
  on public.process_steps for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger process_steps_touch
  before update on public.process_steps
  for each row execute function public.touch_updated_at();
