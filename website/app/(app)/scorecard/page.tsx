import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { recentPeriodStarts, type Cadence } from "@/lib/dates";
import ScorecardClient, { type Metric, type Score } from "@/components/ScorecardClient";

export const dynamic = "force-dynamic";

const PERIODS_PER_CADENCE: Record<Cadence, number> = {
  daily: 14,
  weekly: 13,
  monthly: 12,
  quarterly: 4,
};

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const anchorsByCadence: Record<Cadence, string[]> = {
    daily: recentPeriodStarts("daily", PERIODS_PER_CADENCE.daily),
    weekly: recentPeriodStarts("weekly", PERIODS_PER_CADENCE.weekly),
    monthly: recentPeriodStarts("monthly", PERIODS_PER_CADENCE.monthly),
    quarterly: recentPeriodStarts("quarterly", PERIODS_PER_CADENCE.quarterly),
  };
  // Oldest anchor across all cadences gates the score query lower bound.
  const oldest = (["daily", "weekly", "monthly", "quarterly"] as Cadence[])
    .map((c) => anchorsByCadence[c][0])
    .sort()[0];

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: metrics }, { data: scores }] = await Promise.all([
    supabase
      .from("scorecard_metrics")
      .select("id, owner_user_id, name, unit, target_op, target_value, target_value_max, sort_order, cadence")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order", { ascending: true }),
    supabase
      .from("scorecard_scores")
      .select("id, metric_id, period_start, value")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .gte("period_start", oldest),
  ]);

  return (
    <div className="max-w-7xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 4 — Finance & Data</div>
        <h1 className="text-4xl font-bold">Scorecard</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          The numbers that say the business is healthy. Tab between cadences.
        </p>
      </header>

      <ScorecardClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        anchorsByCadence={anchorsByCadence}
        initialMetrics={(metrics ?? []) as Metric[]}
        initialScores={(scores ?? []) as Score[]}
      />
    </div>
  );
}
