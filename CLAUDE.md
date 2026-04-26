# Dru's Bloom

## Goal
Build "Dru's Bloom" — an internal team operating system whose **feature set and workflows** mirror Bloom Growth OS (https://www.bloomgrowth.com/). 10-person team, all members can view and edit all OS data. Multi-tenant-ready schema for a future SaaS pivot.

**Scope discipline:** only ship features that exist in Bloom Growth. Do not import patterns from other OS tools.

**IP guardrail:** replicate *functionality and workflows*, not visual design or copy. Build our own UI in Tailwind/shadcn; write our own labels and help text. Do not copy Bloom Growth's CSS, screenshots, marketing copy, or icons.

## Core modules to replicate
1. **Vision / Business Plan** — long-term vision, 3-year picture, 1-year plan
2. **Annual Goals** — company-level yearly objectives
3. **Quarterly Rocks** — 90-day priorities, owner-assigned, on/off track
4. **Scorecard** — weekly measurables, owners, red/green thresholds, 13-week trailing view
5. **Accountability Chart** — seats, roles, reporting structure
6. **Issues List** — short-term and long-term issues, IDS workflow
7. **To-Dos** — 7-day action items from meetings
8. **Headlines / People Headlines**
9. **Meetings — Weekly L10** — agenda timer, segue, scorecard review, rock review, headlines, to-dos, IDS, conclude (rate the meeting)
10. **Quarterly / Annual planning sessions**

## Folder layout
- `architecture/` — system design, ERDs, module specs
- `website/` — Next.js app (frontend + API)
- `supabase/` — DB schema, migrations, RLS policies, auth
- `agents/` — internal team agents (PM, dev, designer)
- `context/` — reference material on Bloom Growth features
- `working_files/` — scratch / WIP

## Stack (proposed — confirm with user)
- Next.js (App Router) + TypeScript
- Supabase (Postgres, Auth, Realtime, Storage)
- Tailwind + shadcn/ui
- Vercel deploy

## Rules
- Deploy only via git push → CI/CD (no Vercel CLI deploys).
- No `git add .` / no `--no-verify` / no force push.
- Never commit `.env`.
- All schema changes via Supabase migrations.
