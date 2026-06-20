# Blooming OS

## Goal
Build "Blooming OS", a multi-business operating system that implements the Bloom Growth OS™ methodology. First org: Xood (Company X). Internal use first; multi-tenant-ready schema for future SaaS pivot.

**Methodology:** Bloom Growth OS™, the 8 Essentials and the Bloom Growth Journey. Reference platform: bloomgrowth.com.

## Positioning
Blooming OS is **our software, running on Bloom's methodology**. Two different things.

- ✅ Adopt Bloom Growth OS™ as the operating methodology and use its terminology internally.
- ❌ Do not brand the product as "Bloom Growth" or anything confusingly similar.
- ❌ Do not copy bloomgrowth.com marketing copy, logo, color palette, or visual design.
- ❌ Do not represent the product as an official Bloom Growth product.

Methodology attribution lives in the in-app footer.

## Methodology terminology (strict Bloom canon)

We follow **Bloom Growth™ canon, not EOS** — they overlap but differ in vocabulary. Decision recorded May 2026; full table at `resources/methodology/bloom-vs-eos-terminology.md`.

| Concept | Bloom canon (use) | EOS equivalent (avoid) |
|---|---|---|
| Weekly leadership meeting | **Bloom Weekly™** | L10 |
| Weekly metrics | **KPIs / Scorecard** | Scorecard |
| 90-day commitments | **Quarterly Priorities** | Rocks |
| Issues / problems list | **O&O (Obstacles & Opportunities)** | Issues |
| Issue resolution method | **DDD: Discover, Discuss, Decide** | IDS: Identify, Discuss, Solve |
| Action items | **To-dos** | To-dos |
| Good news shares | **Headlines** | Headlines |
| Org structure | **Org chart / Accountability Map** | Accountability Chart |
| Strategy doc | **Business Plan** (11-step template) | V/TO |
| Meeting close | **Wrap-up** | Conclude |
| First section | **Check-in** | Segue |
| Item capture overflow | "Add it to the O&O" / "faucet to funnel" | Parking Lot |
| Three meeting must-haves | **Three P's: Purpose, Process, Payoff** | (no equivalent) |

**The Bloom Weekly™ canonical agenda** (90 min): Check-in / KPIs / Quarterly Priorities / Headlines / To-dos / O&O (DDD) / Wrap-up. Source: `resources/methodology/bloom-weekly-canonical-agenda.md`.

Database tables follow the Bloom names: `oo_items` (not `issues`), `phase` enum with values `discover/discuss/decide/solved/dropped`, `quarterly_priorities` (Rocks).

## Visual identity
Per the **Xood brand guide** (`resources/methodology/xood-brand-guide.md`):
- **Typeface:** Google Sans Flex preferred; **DM Sans** is shipped as the loaded fallback (Black/Bold for headlines, Semibold for sub-tagline, Light for body, Extra Light for notes). No other typefaces.
- **Palette:** Xood Blue `#105AFF`, Xood Deep Blue `#1E31A8`, Xood Orange `#FF5900`, Xood Grey `#0C1B21`. Tints at 80/60/40/20% are blessed. Plus utility white `#F2F2F2` and danger red `#FF3B30` for status only. Do not introduce other colors.
- **Rules:** Xood Blue is the primary CTA. Xood Deep Blue for section labels, links, secondary surfaces. Xood Orange for warnings / off-track only. Background is Xood Grey. Logo safe area: 1/4 X (primary) or 1/3 X (brandmark). Min logo size: 56px / 30px. Never recolor, rotate, distort, or apply effects to the logo.
- **Voice (kept from prior guide):** Normal caps for headlines (never all-caps body). No em dashes. No corporate jargon.
- **Adaptation:** in-app shell uses the same palette and font but a wider container and no scroll-reveal on dense data views.

## Stack
- Next.js 15 (App Router) + TypeScript (strict)
- Supabase (Postgres, Auth, Realtime)
- Tailwind v3 + tokens from style guide
- Magic link + Google SSO via `@supabase/ssr`
- **Deviation from spec:** Auth.js (NextAuth) is in the spec; we use `@supabase/ssr` instead. Functionally equivalent; avoids a rewrite.
- **Deviation from spec:** raw SQL migrations under `supabase/migrations/` for now. Prisma migration deferred until first non-trivial domain CRUD lands.
- **Deviation from spec:** flat URL routes (`/plan`, `/scorecard`). The `/[orgSlug]/...` URL prefix lands when org #2 is onboarded.

## Multi-tenancy
- All domain tables carry `org_id`. RLS gates everything through `is_org_member()` / `is_org_admin()`.
- Soft delete on every table via `archived_at`.
- Audit log: generic `audit_events` table populated by triggers on Quarterly Priorities, O&O items, To-Dos, Metrics, Headlines, Meetings tables.

## Build order (per spec §9)
- **Phase 0 (done):** scaffold, auth, org/membership, app shell with 8-Essentials sidebar, section_content editing for every site-map page.
- **Phase 1 (in progress, May 2026):** The Plan (full editor), Quarterly Priorities, O&O, To-Dos, Headlines, Scorecard, Bloom Weekly live meeting view, member picker, meetings persistence.
- **Phase 2:** Workspaces (Spaces, multi-org switcher), Bloom Weekly digests (email/Slack), Scorecard polish (departments, definitions, variance views).
- **Phase 3:** Accountability Map (org chart), Quarterly 1:1, RPRS (Right Person Right Seat), Bloom Quarterly + Annual templates, Documents.
- **Phase 4:** Process Library, Sales Pipeline, Team Health Pulse, Calendar push, search, ⌘K, PDF export, bilingual EN/VI.

## Agents
Five agent definitions in `.claude/agents/`:
- **`bloom-eos-coach`** — methodology fidelity (Bloom canon, terminology, ritual adherence)
- **`web-developer`** — Next.js + Supabase implementation
- **`designer`** — Xood brand guide enforcement
- **`product-manager`** — phase planning, scope management
- **`project-manager`** — status reports grounded in actual git/migrations/code

Methodology source material lives in `resources/methodology/` (the coach reads from it).

## Rules
- Deploy only via git push → CI/CD. No Vercel CLI deploys.
- No `git add .` / no `--no-verify` / no force push.
- Never commit `.env`. Service role keys land in `.env.local` only.
- All schema changes via Supabase migrations under `supabase/migrations/`.
- Voice: no em dashes, no corporate jargon, normal caps for headings.
