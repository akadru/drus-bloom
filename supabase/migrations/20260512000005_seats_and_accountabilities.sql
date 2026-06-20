-- Essential 2: Org Chart / Accountability Map (Bloom canon)
--   * seats: a position on the chart (e.g. CEO, Head of Marketing)
--   * seat_accountabilities: bulleted list of what that seat owns
-- Each seat has one occupant (or none if hiring). Hierarchy via parent_seat_id.

------------------------------------------------------------
-- seats
------------------------------------------------------------
create table public.seats (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  parent_seat_id uuid references public.seats(id) on delete cascade,
  title text not null,
  occupant_user_id uuid references auth.users(id) on delete set null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index seats_org_parent_idx
  on public.seats(org_id, parent_seat_id, sort_order)
  where archived_at is null;
create index seats_occupant_idx
  on public.seats(occupant_user_id)
  where archived_at is null;

alter table public.seats enable row level security;

create policy "members read seats"
  on public.seats for select
  using (public.is_org_member(org_id));

create policy "members write seats"
  on public.seats for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create trigger seats_touch
  before update on public.seats
  for each row execute function public.touch_updated_at();

create trigger seats_audit
  after insert or update or delete on public.seats
  for each row execute function public.write_audit_event('seat');

------------------------------------------------------------
-- seat_accountabilities
------------------------------------------------------------
create table public.seat_accountabilities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  seat_id uuid not null references public.seats(id) on delete cascade,
  text text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create index seat_accountabilities_seat_idx
  on public.seat_accountabilities(seat_id, sort_order)
  where archived_at is null;

alter table public.seat_accountabilities enable row level security;

create policy "members read seat accountabilities"
  on public.seat_accountabilities for select
  using (public.is_org_member(org_id));

create policy "members write seat accountabilities"
  on public.seat_accountabilities for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));
