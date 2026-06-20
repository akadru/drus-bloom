# Bloom Growth Clone — High-Level Plan

## 1. Product scope (mirror of Bloom Growth OS)

| Module | Purpose | Key entities |
|---|---|---|
| Auth & Org | Multi-tenant team login | `organizations`, `users`, `memberships`, `roles` |
| Business Plan / Vision | Long-term direction | `vision`, `core_values`, `core_focus`, `10yr_target`, `marketing_strategy`, `3yr_picture`, `1yr_plan` |
| Annual Goals | Yearly company goals | `annual_goals` (year, goal, owner, status) |
| Quarterly Rocks | 90-day priorities | `rocks` (quarter, title, owner, status: on-track/off-track/done) |
| Scorecard | Weekly measurables | `metrics`, `metric_entries` (week, value), `goal` (target), `direction` (≥/≤) |
| Accountability Chart | Org structure | `seats`, `seat_roles`, `seat_holders`, `parent_seat_id` |
| Issues | Short / long term issues | `issues` (list_type, title, description, owner, solved_at) |
| To-Dos | 7-day actions | `todos` (title, owner, due_date, completed_at, source_meeting_id) |
| Headlines | Customer / employee headlines | `headlines` (type, text, created_at) |
| Meetings | L10 + Quarterly + Annual | `meetings`, `meeting_attendees`, `meeting_ratings`, `meeting_agenda_items` |

## 2. L10 meeting flow (must match Bloom)

1. Segue (5 min) — personal/business best
2. Scorecard review (5 min)
3. Rock review (5 min)
4. Customer / Employee Headlines (5 min)
5. To-Do review (5 min)
6. IDS — Identify, Discuss, Solve (60 min)
7. Conclude (5 min) — recap to-dos, cascading messages, rate meeting (1–10)

Timer per section, real-time co-presence (Supabase Realtime), persistent meeting record.

## 3. Phased delivery

### Phase 0 — Foundations (Week 1)
- Repo + Next.js scaffold
- Supabase project, auth, multi-tenant schema
- Org/team invite flow
- Base UI shell + nav

### Phase 1 — Static OS data (Week 2–3)
- Business Plan / Vision page (all V/TO sections)
- Accountability Chart (drag-drop seats)
- Annual Goals CRUD
- Quarterly Rocks CRUD with status

### Phase 2 — Scorecard (Week 4)
- Metric definitions + weekly entry grid (13-week trailing)
- Color coding vs goal
- Owner filter

### Phase 3 — Issues & To-Dos (Week 5)
- Short/long-term issues lists
- To-dos with due date, completion
- Bulk move issue → rock / to-do

### Phase 4 — L10 Meeting Mode (Week 6–7)
- Live meeting view, section timer, in-meeting edits
- Real-time presence
- Conclude flow + rating

### Phase 5 — Quarterly / Annual sessions (Week 8)
- Quarterly planning agenda
- Annual planning agenda
- Rock-setting workflow

### Phase 6 — Polish (Week 9)
- Notifications (email digest, to-do reminders)
- Mobile-responsive pass
- Permissions / role hardening

## 4. Confirmed decisions
- **Stack:** Next.js + Supabase + Tailwind/shadcn + Vercel
- **Tenancy:** Internal use first (single org, ~10 users). Schema still designed multi-tenant-ready so the SaaS pivot is a config flip, not a rewrite.
- **Hosting:** Vercel
- **Team size:** 10
- **Product name:** "Blooming OS" (first org: Xood / Company X)
- **Auth:** Magic link + Google SSO (Supabase)
- **Team access model:** All members of the org can view and edit all OS data (Vision, Rocks, Scorecard, Issues, To-Dos, Meetings). Admin role can manage seats and invites.

## 5. Next step
Lock auth choice, then `architecture/docs/01-data-model.md` (ERD + first Supabase migration).
