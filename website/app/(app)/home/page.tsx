import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { currentQuarter, recentPeriodStarts, type Cadence } from "@/lib/dates";
import HomeClient, { type HomeData } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

const CADENCES: Cadence[] = ["daily", "weekly", "monthly", "quarterly"];
const TRAILING_PERIODS = 4;

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) {
    return (
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold mb-2">Welcome</h1>
        <p style={{ color: "var(--muted)" }}>
          You are not yet a member of any organization. Ask an admin for an invite.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id ?? "";
  const quarter = currentQuarter();

  // Precompute every cadence's recent period anchors and the global oldest, so we can fetch scores once.
  const anchorsByCadence: Record<Cadence, string[]> = {
    daily: recentPeriodStarts("daily", TRAILING_PERIODS),
    weekly: recentPeriodStarts("weekly", TRAILING_PERIODS),
    monthly: recentPeriodStarts("monthly", TRAILING_PERIODS),
    quarterly: recentPeriodStarts("quarterly", TRAILING_PERIODS),
  };
  const oldestAnchor = CADENCES.map((c) => anchorsByCadence[c][0]).sort()[0];

  const [
    { data: coreValues },
    { data: myRocks },
    { data: myTodos },
    { data: myMetrics },
    { data: privateNotes },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("core_values")
      .select("id, name, description, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, quarter, is_company_rock, due_at")
      .eq("org_id", orgId)
      .eq("owner_user_id", userId)
      .eq("quarter", quarter)
      .is("archived_at", null)
      .order("is_company_rock", { ascending: false })
      .order("sort_order"),
    supabase
      .from("todos")
      .select("id, title, due_at, completed_at")
      .eq("org_id", orgId)
      .eq("owner_user_id", userId)
      .is("archived_at", null)
      .order("completed_at", { ascending: true, nullsFirst: true })
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(50),
    supabase
      .from("scorecard_metrics")
      .select("id, name, unit, target_op, target_value, target_value_max, cadence")
      .eq("org_id", orgId)
      .eq("owner_user_id", userId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("private_notes")
      .select("id, body, pinned, updated_at")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(20),
    supabase
      .from("profiles")
      .select("display_name, email")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const metricIds = (myMetrics ?? []).map((m) => m.id);
  const { data: myScores } = metricIds.length
    ? await supabase
        .from("scorecard_scores")
        .select("id, metric_id, period_start, value")
        .eq("org_id", orgId)
        .is("archived_at", null)
        .in("metric_id", metricIds)
        .gte("period_start", oldestAnchor)
    : { data: [] };

  const data: HomeData = {
    quarter,
    anchorsByCadence,
    coreValues: (coreValues ?? []) as HomeData["coreValues"],
    myRocks: (myRocks ?? []) as HomeData["myRocks"],
    myTodos: (myTodos ?? []) as HomeData["myTodos"],
    myMetrics: (myMetrics ?? []) as HomeData["myMetrics"],
    myScores: (myScores ?? []) as HomeData["myScores"],
    privateNotes: (privateNotes ?? []) as HomeData["privateNotes"],
  };

  const displayName =
    profile?.display_name || profile?.email?.split("@")[0] || user?.email?.split("@")[0] || "there";

  return <HomeClient orgId={orgId} currentUserId={userId} displayName={displayName} data={data} />;
}
