# Bloom Org Chart / Accountability Map

Source: *Bloom Growth Org Chart worksheet* (PDF, 6 pages).

Bloom calls this an **"org chart"** or **"accountability map"** — NOT "Accountability Chart" (that's the EOS term).

## The 5-step build process

### Step 1 — Start at the top
List top executives (CEO, CFO, COO, board members, advisors).

### Step 2 — List accountabilities (per role)
Each role gets multiple accountabilities. Example from PDF:

> **Tom Lewis — CEO**
> - Company Vision
> - Increasing ROI by 25%
> - Capital Allocations
> - Strategic company plan
> - Motivating subordinates engagement
> - Staying knowledgeable about changes

### Step 3 — Move down the organization
Department heads and managers below the C-suite. Each position has Name, Department, Accountabilities.

### Step 4 — Continue with individual positions
Specific positions within each department. Each has Name & Position + Accountabilities.

### Step 5 — Review and revisit
Periodically ask:
- Are these roles still relevant?
- Is any team member over- or underworked?
- Is there an area we'd like to expand on / hire for?
- Has someone moved or left in the past few months?
- Is each role clearly defined?
- Has any department restructured?

## The 6 tips for an effective org chart

1. **Assign one person per accountability.** Eliminates confusion.
2. **Be specific.** Not "marketing" — say "digital marketing" or "product marketing."
3. **Map it out and visualize it.** Whiteboard or paper, not just a list.
4. **Collaborate with the team.** Build it together, don't impose top-down.
5. **Review regularly.** Schedule a recurring review.
6. **Be flexible.** Expect it to evolve.

## Implications for Blooming OS `/accountability-chart` route

Current state: stub `SectionPage`.

For canon-fit, the data model needs:

```sql
create table seats (
  id uuid primary key,
  org_id uuid,
  parent_seat_id uuid references seats(id),  -- hierarchy
  title text not null,                       -- "CEO", "Head of Marketing"
  -- one person per seat (can be empty if hiring)
  occupant_user_id uuid references auth.users(id),
  archived_at timestamptz
);

create table seat_accountabilities (
  id uuid primary key,
  seat_id uuid references seats(id),
  text text not null,                        -- one accountability per row
  sort_order int,
  archived_at timestamptz
);
```

The UI is a tree visualization (like the prototype's `renderOrg` function in `bloom-growth-os.html`) where each node shows Name, Title, and a list of accountabilities. Phase 3 work per [CLAUDE.md](../../CLAUDE.md).

## Naming note

Per the EOS-vs-Bloom terminology table, the route name `/accountability-chart` uses the **EOS** name. Strict Bloom would be `/org-chart` or `/accountability-map`. Decision pending.
