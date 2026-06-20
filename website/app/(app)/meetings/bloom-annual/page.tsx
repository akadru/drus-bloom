import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import { currentQuarter, nextQuarter, recentPeriodStarts } from "@/lib/dates";
import BloomAnnualClient, {
  type AnnualData,
  type RecentMeeting,
} from "@/components/BloomAnnualClient";

export const dynamic = "force-dynamic";

const QUARTERS_TRAILING = 8;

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
  const next = nextQuarter(thisQuarter);
  const quarterlyAnchors = recentPeriodStarts("quarterly", QUARTERS_TRAILING);
  const oldestAnchor = quarterlyAnchors[0];
  const yearString = new Date().getUTCFullYear().toString();

  const [
    { data: yearRocks },
    { data: nextRocks },
    { data: longTermOO },
    { data: kpiMetrics },
    { data: kpiScores },
    { data: coreValues },
    { data: planSections },
    { data: recent },
    { data: threePs },
    { data: scratchNotes },
  ] = await Promise.all([
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, is_company_rock, owner_user_id, quarter")
      .eq("org_id", orgId)
      .like("quarter", `${yearString}-Q%`)
      .is("archived_at", null)
      .order("quarter")
      .order("is_company_rock", { ascending: false }),
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, is_company_rock, owner_user_id, quarter")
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
      .order("priority", { ascending: false }),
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
      .from("core_values")
      .select("id, name, description, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("section_content")
      .select("section_key, body")
      .eq("org_id", orgId)
      .in("section_key", [
        "plan_5yr_vision",
        "plan_3yr_revenue",
        "plan_3yr_profit",
        "plan_3yr_measurables",
        "plan_1yr_revenue",
        "plan_1yr_profit",
        "plan_1yr_measurables",
        "plan_1yr_annual_goals",
        "plan_marketing_ideal_client",
        "plan_marketing_differentiators",
      ]),
    supabase
      .from("meetings")
      .select("id, started_at, ended_at, stats")
      .eq("org_id", orgId)
      .eq("kind", "bloom_annual")
      .is("archived_at", null)
      .order("started_at", { ascending: false })
      .limit(10),
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_annual_three_ps")
      .maybeSingle(),
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_annual_scratch_notes")
      .maybeSingle(),
  ]);

  const planSnapshot: Record<string, string> = {};
  for (const row of planSections ?? []) planSnapshot[row.section_key] = row.body ?? "";

  const data: AnnualData = {
    year: yearString,
    nextQuarter: next,
    quarterlyAnchors,
    yearRocks: (yearRocks ?? []) as AnnualData["yearRocks"],
    nextRocks: (nextRocks ?? []) as AnnualData["nextRocks"],
    longTermOO: (longTermOO ?? []) as AnnualData["longTermOO"],
    kpiMetrics: (kpiMetrics ?? []) as AnnualData["kpiMetrics"],
    kpiScores: (kpiScores ?? []) as AnnualData["kpiScores"],
    coreValues: (coreValues ?? []) as AnnualData["coreValues"],
    planSnapshot,
  };

  return (
    <BloomAnnualClient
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
