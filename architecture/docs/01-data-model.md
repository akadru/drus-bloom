# Dru's Bloom — Data Model (v1)

Postgres via Supabase. All tables carry `org_id` from day one (multi-tenant-ready). RLS: a user can read/write rows where `org_id` is in their `memberships`.

## Auth & tenancy
- `organizations` — id, name, created_at
- `users` — managed by Supabase Auth
- `memberships` — user_id, org_id, role (`admin` | `member`), created_at
- `invites` — org_id, email, role, token, expires_at, accepted_at

## Vision / Business Plan
- `business_plans` — org_id (1:1)
- `core_values` — plan_id, value, sort_order
- `core_focus` — plan_id, purpose, niche
- `long_term_target` — plan_id, target_text, target_date
- `marketing_strategy` — plan_id, target_market, three_uniques[], proven_process, guarantee
- `three_year_picture` — plan_id, future_date, revenue, profit, measurables[], looks_like[]
- `one_year_plan` — plan_id, future_date, revenue, profit, measurables[], goals[]

## Annual Goals
- `annual_goals` — org_id, year, title, owner_user_id, status (`on_track`|`off_track`|`done`)

## Quarterly Rocks
- `rocks` — org_id, quarter (e.g. `2026-Q2`), title, description, owner_user_id, status, is_company_rock, created_at

## Scorecard
- `metrics` — org_id, name, owner_user_id, goal_value, direction (`gte`|`lte`|`between`), goal_min, goal_max, sort_order, archived_at
- `metric_entries` — metric_id, week_start_date (Monday), value, note
- Unique (metric_id, week_start_date)

## Accountability Chart
- `seats` — org_id, title, parent_seat_id, sort_order
- `seat_roles` — seat_id, role_text, sort_order  *(the 5 roles per seat)*
- `seat_holders` — seat_id, user_id  *(may be empty / multiple)*

## Issues
- `issues` — org_id, list_type (`short_term`|`long_term`), title, description, owner_user_id, created_at, solved_at, source_meeting_id

## To-Dos
- `todos` — org_id, title, owner_user_id, due_date, completed_at, source_meeting_id

## Headlines
- `headlines` — org_id, headline_type (`customer`|`employee`), text, created_at, archived_at

## Meetings
- `meetings` — org_id, meeting_type (`l10`|`quarterly`|`annual`), scheduled_at, started_at, ended_at, status
- `meeting_attendees` — meeting_id, user_id, joined_at
- `meeting_section_timings` — meeting_id, section (`segue`|`scorecard`|`rocks`|`headlines`|`todos`|`ids`|`conclude`), started_at, ended_at
- `meeting_ratings` — meeting_id, user_id, rating (1–10), comment
- `cascading_messages` — meeting_id, text

## Realtime channels (L10 mode)
- `meeting:{id}:presence` — who's in the room
- `meeting:{id}:section` — current active section + timer
- Postgres changes on `issues`, `todos`, `headlines`, `metric_entries` for in-meeting edits

## RLS sketch
```sql
-- example: rocks
create policy "members can read org rocks"
  on rocks for select
  using (org_id in (select org_id from memberships where user_id = auth.uid()));

create policy "members can write org rocks"
  on rocks for all
  using (org_id in (select org_id from memberships where user_id = auth.uid()))
  with check (org_id in (select org_id from memberships where user_id = auth.uid()));
```

## Migration order
1. orgs, memberships, invites
2. business_plans + V/TO child tables
3. annual_goals, rocks
4. metrics, metric_entries
5. seats, seat_roles, seat_holders
6. issues, todos, headlines
7. meetings + children
8. RLS policies (one migration per table group)

## Resolved decisions
- **Soft-delete:** every table gets `archived_at timestamptz null`. Default queries filter `archived_at is null`. No hard deletes from the UI.
- **Audit log:** generic `audit_events` table — `org_id, actor_user_id, entity_type, entity_id, action (create|update|delete|restore), changes jsonb, created_at`. Populated by Postgres triggers on Rocks, Issues, To-Dos, Metrics, Annual Goals, Business Plan tables. UI surfaces a "History" tab on each record.
- **File attachments:** deferred (recommended Phase 4.5). Schema designed as a polymorphic side table when added: `attachments(org_id, entity_type, entity_id, storage_path, file_name, mime_type, size_bytes, uploaded_by, uploaded_at, archived_at)` + Supabase Storage bucket with org-scoped RLS. No changes to Rocks/Issues tables required.
