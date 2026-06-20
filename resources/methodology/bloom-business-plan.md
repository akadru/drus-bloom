# Bloom Business Plan template

Source: *Bloom Growth Business Plan template* (PDF, 12 pages).

This is the canonical Bloom artifact for "The Plan" / V/TO equivalent. Note: Bloom's template is **much more detailed than EOS's V/TO** — it's a proper business plan structured around 11 steps, not a one-page document.

## The 11 steps

### Step 1 — Executive Summary
- Mission
- Vision
- Core values
- Key points of the business idea

*Tip from PDF: fill this out **last**, after Steps 2–11 are done.*

### Step 2 — Business Description
- Products or services
- Target market
- Competitive advantage
- Unique selling proposition

### Step 3 — Financial Plan
- Start-up costs
- Revenue projections (1–3 years)
- Expense budget
- Cash flow statement
- Financing strategy
- Break-even analysis

### Step 4 — Target Audience
- Who is your ideal customer?
- Demographics: age, gender, location, income
- Psychographics: interests, values, lifestyle
- Pain points
- How does your product address those needs?

### Step 5 — Goals and Objectives (per department)
SMART format. PDF gives examples for Sales, Leadership, Marketing, Support, HR, Finance.

| Field | |
|---|---|
| Department | |
| Goal | |
| Objective | |

### Step 6 — Strategies and Action Plans (per department)
Break each objective into specific tasks, assigned, with deadlines.

### Step 7 — Performance Metrics
KPIs to track Step 5 goals. (Cross-references the Scorecard / Metrics artifact.)

### Step 8 — Implementation Timeline
Numbered list of milestones with deadlines. PDF shows 7 slots.

### Step 9 — Organizational Structure
Roles, responsibilities, reporting lines, team composition. (Cross-references the Org Chart / Accountability Map artifact.)

### Step 10 — Share Your Plan
Tips: visual aids, highlight key points, encourage two-way communication, tailor to audience, break down complex concepts, discuss implementation, address concerns, follow-up sessions.

PDF advice: *"Add your business plan in visible, central areas to remind your team the direction you're heading in."*

### Step 11 — Monitoring and Evaluation
Periodic reviews. Risk assessment for potential challenges. Contingency plans.

## Implications for Blooming OS `/plan` route

The current `/plan` page is a `SectionPage` stub (single text body). To match Bloom canon, "The Plan" should become an **11-section editor** (one section per step above), not a freeform textarea.

Phase 1 minimum: structure the editor so each step is a separate `section_content` row (use `section_key` like `plan_step_1_exec_summary`, `plan_step_2_business_desc`, etc.). Phase 3 can promote it to a richer editor with structured fields per step (especially Steps 5–6 which want repeatable per-department rows).

Note the contrast with the HTML prototype's Growth Plan page, which uses Mission / Purpose / Category / BHAG / 5-Year Vision / 3-Year Picture / 1-Year Goals / Quarterly Priorities — **that structure is closer to Wickman's V/TO than to Bloom's 11-step Business Plan**. Pick one approach and document the choice.
