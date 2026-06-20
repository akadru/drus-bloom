-- Essential 5 — Customer & Markets / Sales Pipeline.
-- Single deals table with a stage enum. Configurable stages are a Phase 4+ upgrade.

create type public.deal_stage as enum (
  'lead',
  'qualified',
  'proposal',
  'negotiation',
  'won',
  'lost'
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  account text,
  stage public.deal_stage not null default 'lead',
  amount numeric,
  currency text default 'USD',
  owner_user_id uuid references auth.users(id) on delete set null,
  expected_close_date date,
  probability int check (probability between 0 and 100),
  notes text,
  sort_order int not null default 0,
  won_at timestamptz,
  lost_at timestamptz,
  lost_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index deals_org_stage_idx
  on public.deals(org_id, stage, sort_order)
  where archived_at is null;
create index deals_owner_idx
  on public.deals(owner_user_id)
  where archived_at is null;
create index deals_close_idx
  on public.deals(org_id, expected_close_date)
  where archived_at is null and stage not in ('won','lost');

alter table public.deals enable row level security;

create policy "members read deals"
  on public.deals for select
  using (public.is_org_member(org_id));

create policy "members write deals"
  on public.deals for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger deals_touch
  before update on public.deals
  for each row execute function public.touch_updated_at();

create trigger deals_audit
  after insert or update or delete on public.deals
  for each row execute function public.write_audit_event('deal');
