-- Strict Bloom canon: issues → O&O (Obstacles & Opportunities), IDS → DDD (Discover, Discuss, Decide).
-- See resources/methodology/bloom-vs-eos-terminology.md for the decision.

------------------------------------------------------------
-- 1. Rename the enum and update its values
------------------------------------------------------------
alter type public.issue_status rename to oo_phase;

-- Existing 'open' rows become 'discover' (they entered the funnel; nobody touched them yet).
alter type public.oo_phase rename value 'open' to 'discover';

-- Add the two intermediate DDD phases.
alter type public.oo_phase add value if not exists 'discuss' after 'discover';
alter type public.oo_phase add value if not exists 'decide' after 'discuss';

-- 'solved' and 'dropped' stay as terminal states.

------------------------------------------------------------
-- 2. Rename the table + columns
------------------------------------------------------------
alter table public.issues rename to oo_items;

-- 'status' is misleading once we have a real phase enum; align with the prototype's vocabulary.
alter table public.oo_items rename column status to phase;

-- Capture DDD-specific structured fields (matches Bloom's PDF guidance and the HTML prototype).
alter table public.oo_items add column if not exists root_cause text;
alter table public.oo_items add column if not exists options text;
alter table public.oo_items add column if not exists decision text;

-- solution_notes was the freeform field in the EOS-flavored schema; keep it for backwards
-- compatibility but new code should write to `decision` instead.

------------------------------------------------------------
-- 3. Rename indexes to match the new table name
------------------------------------------------------------
alter index public.issues_org_status_idx rename to oo_items_org_phase_idx;
alter index public.issues_owner_idx rename to oo_items_owner_idx;

------------------------------------------------------------
-- 4. Rename triggers + update audit entity_type
------------------------------------------------------------
drop trigger if exists issues_touch on public.oo_items;
drop trigger if exists issues_audit on public.oo_items;

create trigger oo_items_touch
  before update on public.oo_items
  for each row execute function public.touch_updated_at();

create trigger oo_items_audit
  after insert or update or delete on public.oo_items
  for each row execute function public.write_audit_event('oo_item');

------------------------------------------------------------
-- 5. Recreate RLS policies under the new table name
------------------------------------------------------------
drop policy if exists "members read issues" on public.oo_items;
drop policy if exists "members write issues" on public.oo_items;

create policy "members read oo_items"
  on public.oo_items for select
  using (public.is_org_member(org_id));

create policy "members write oo_items"
  on public.oo_items for all
  using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

------------------------------------------------------------
-- 6. Backfill existing audit rows so historical lookups work under the new entity_type
------------------------------------------------------------
update public.audit_events
set entity_type = 'oo_item'
where entity_type = 'issue';
