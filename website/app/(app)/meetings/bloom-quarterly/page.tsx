import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import { currentQuarter, prevQuarter, nextQuarter, recentPeriodStarts } from "@/lib/dates";
import BloomQuarterlyClient, {
  type QuarterlyData,
  type RecentMeeting,
} from "@/components/BloomQuarterlyClient";

export const dynamic = "force-dynamic";

const QUARTERS_TRAILING = 4;

function parseThreePs(body: string) {
  const lines = body.split("\n");
  const grab = (prefix: string) =>
    lines.find((l) => l.toLowerCase().startsWith(prefix.toLowerCase()))?.split(":").slice(1).join(":").trim() ?? "";
  return {
    purpose: grab("purpose"),
    process: grab("process"),
    payoff: grab("payoff"),
  };
}

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);

  const thisQuarter = currentQuarter();
  const prior = prevQuarter(thisQuarter);
  const next = nextQuarter(thisQuarter);

  const quarterlyAnchors = recentPeriodStarts("quarterly", QUARTERS_TRAILING);
  const oldestAnchor = quarterlyAnchors[0];

  const [
    { data: priorRocks },
    { data: nextRocks },
    { data: longTermOO },
    { data: kpiMetrics },
    { data: kpiScores },
    { data: recent },
    { data: threePs },
    { data: scratchNotes },
  ] = await Promise.all([
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, is_company_rock, owner_user_id, quarter")
      .eq("org_id", orgId)
      .eq("quarter", prior)
      .is("archived_at", null)
      .order("is_company_rock", { ascending: false })
      .order("sort_order"),
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, is_company_rock, owner_user_id, quarter, due_at")
      .eq("org_id", orgId)
      .eq("quarter", next)
      .is("archived_at", null)
      .order("is_company_rock", { ascending: false })
      .order("sort_order"),
    supabase
      .from("oo_items")
      .select("id, title, phase, priority, is_long_term, decision, owner_user_id")
      .eq("org_id", orgId)
      .eq("is_long_term", true)
      .is("archived_at", null)
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("scorecard_metrics")
      .select("id, name, unit, target_op, target_value, target_value_max, owner_user_id, cadence")
      .eq("org_id", orgId)
      .eq("cadence", "quarterly")
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("scorecard_scores")
      .select("id, metric_id, period_start, value")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .gte("period_start", oldestAnchor),
    supabase
      .from("meetings")
      .select("id, started_at, ended_at, stats")
      .eq("org_id", orgId)
      .eq("kind", "bloom_quarterly")
      .is("archived_at", null)
      .order("started_at", { ascending: false })
      .limit(10),
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_quarterly_three_ps")
      .maybeSingle(),
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_quarterly_scratch_notes")
      .maybeSingle(),
  ]);

  const data: QuarterlyData = {
    thisQuarter,
    priorQuarter: prior,
    nextQuarter: next,
    quarterlyAnchors,
    priorRocks: (priorRocks ?? []) as QuarterlyData["priorRocks"],
    nextRocks: (nextRocks ?? []) as QuarterlyData["nextRocks"],
    longTermOO: (longTermOO ?? []) as QuarterlyData["longTermOO"],
    kpiMetrics: (kpiMetrics ?? []) as QuarterlyData["kpiMetrics"],
    kpiScores: (kpiScores ?? []) as QuarterlyData["kpiScores"],
  };

  return (
    <BloomQuarterlyClient
      orgId={orgId}
      currentUserId={user?.id ?? ""}
      currentUserEmail={user?.email ?? "anonymous"}
      members={members}
      data={data}
      recent={(recent ?? []) as RecentMeeting[]}
      initialThreePs={parseThreePs(threePs?.body ?? "")}
      initialMeetingNotes={scratchNotes?.body ?? ""}
    />
  );
}
