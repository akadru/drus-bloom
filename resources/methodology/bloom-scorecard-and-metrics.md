# Bloom Scorecard / Metrics — canonical structure

Sources: *Bloom Growth Scorecard template* (PDF) + *Bloom Growth Metrics worksheet* (PDF).

## The 6-step Metrics workflow

1. **Define your desired outcome.** "What is the outcome I am looking for?" Per department.
2. **Identify your metrics.** What measures will track progress to that outcome?
3. **Define your metrics (SMART).** Specific numerical values — Specific, Measurable, Achievable, Relevant, Time-bound.
4. **Assign accountability.** One person per metric.
5. **Set targets.** Challenging but achievable. Research industry benchmarks.
6. **Track and review weekly.** In the Bloom Weekly meeting.

## Scorecard table columns (canonical)

| KPI name | Definition | Target | Actual | Variance | Notes |
|---|---|---|---|---|---|

Where **Variance** is the difference between Actual and Target (e.g., +10% means exceeded; −10% means missed).

## Analysis & insights table (separate from the score table)

| Metric name | Trend (positive / negative / neutral) | Analysis / insights |
|---|---|---|

This is a quarterly/monthly review artifact, not part of the weekly Scorecard. The weekly meeting just reviews on/off-target; deeper insight conversations happen separately.

## Example metrics by department (from PDF)

### Sales
- Monthly sales growth
- Quote-to-close ratio
- Average purchase value
- Monthly calls/emails per sales rep
- Sales by contact method
- Average deal size
- Average sales cycle length
- Lead-to-sale ratio

### Marketing
- Marketing ROI
- Traffic to MQL
- Email CTR
- Email open rate
- Impressions on ads
- Reach on ads
- Customer acquisition cost
- Customer lifetime value

### Finance
- Gross profit margin
- Return on sales
- Net profit margin
- Operating cash flow ratio
- Working capital
- Current accounts receivable ratio
- Current accounts payable ratio
- Cash conversion cycle

### Human Resources
- Average interviewing cost
- Average length of placement
- Average salary
- Email open rate (likely typo in source — reads as "internal comms open rate")
- Average number of training per employee
- Employee turnover rate
- Average number of unpaid leave per employee
- Compensation cost as a percentage of revenue
- Employee training satisfaction

### Operations
- Variable cost (COGS)
- Fixed cost / overhead cost
- Units produced
- Spillage and waste in units
- Equipment downtime
- Number of calls into customer service
- Total recordable incident rate
- Safety audits

## Implications for Blooming OS

The current `scorecard_metrics` table tracks: name, unit, target_op (gte/lte/eq/between), target_value. **Missing vs Bloom canon:**

1. **`definition` field** — Bloom expects each KPI to have a written definition. Useful for shared understanding when a new team member joins. Worth adding as `description text`.
2. **`variance` derived field or column** — Bloom emphasizes variance display, not just the raw value. Either compute on read or store on insert.
3. **`notes` per cell** — Bloom's table has a Notes column at the row level (per metric, not per week). My migration has `note text` per `scorecard_scores` row, which is per-week — that's actually richer than the canon, so it's fine.
4. **No "trend" / "analysis" surface yet.** The quarterly insight artifact (Trend + Analysis/insights table) is a separate Phase 3+ feature.
5. **No department grouping.** Bloom organizes metrics by department. My table is flat. Consider adding `department text` or a `departments` table for the multi-team case (Phase 2+).
