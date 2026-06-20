import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import { recentWeekStarts, currentQuarter, weekStartMonday } from "@/lib/dates";
import BloomWeeklyClient, { type MeetingData, type RecentMeeting } from "@/components/BloomWeeklyClient";

export const dynamic = "force-dynamic";

const TRAILING_WEEKS = 6;

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);

  const weeks = recentWeekStarts(TRAILING_WEEKS);
  const oldest = weeks[0];
  const quarter = currentQuarter();
  const thisWeek = weekStartMonday();

  const [
    { data: metrics },
    { data: scores },
    { data: rocks },
    { data: headlines },
    { data: todos },
    { data: ooItems },
    { data: recent },
    { data: threePs },
    { data: scratchNotes },
  ] = await Promise.all([
    supabase
      .from("scorecard_metrics")
      .select("id, name, unit, target_op, target_value, target_value_max, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("scorecard_scores")
      .select("id, metric_id, period_start, value")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .gte("period_start", oldest),
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, is_company_rock, owner_user_id")
      .eq("org_id", orgId)
      .eq("quarter", quarter)
      .is("archived_at", null)
      .order("is_company_rock", { ascending: false })
      .order("sort_order"),
    supabase
      .from("headlines")
      .select("id, kind, body, shared_in_meeting_at, author_user_id")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .is("shared_in_meeting_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("todos")
      .select("id, title, due_at, completed_at, owner_user_id")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("due_at", { ascending: true, nullsFirst: false }),
    supabase
      .from("oo_items")
      .select("id, title, phase, priority, is_long_term, decision, solution_notes, owner_user_id")
      .eq("org_id", orgId)
      .eq("is_long_term", false)
      .is("archived_at", null)
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("meetings")
      .select("id, started_at, ended_at, stats")
      .eq("org_id", orgId)
      .eq("kind", "bloom_weekly")
      .is("archived_at", null)
      .order("started_at", { ascending: false })
      .limit(10),
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_weekly_three_ps")
      .maybeSingle(),
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_weekly_scratch_notes")
      .maybeSingle(),
  ]);

  const data: MeetingData = {
    weeks,
    quarter,
    thisWeek,
    metrics: (metrics ?? []) as MeetingData["metrics"],
    scores: (scores ?? []) as MeetingData["scores"],
    rocks: (rocks ?? []) as MeetingData["rocks"],
    headlines: (headlines ?? []) as MeetingData["headlines"],
    todos: (todos ?? []) as MeetingData["todos"],
    ooItems: (ooItems ?? []) as MeetingData["ooItems"],
  };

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

  return (
    <BloomWeeklyClient
      orgId={orgId}
      currentUserId={user?.id ?? ""}
      currentUserEmail={user?.email ?? "anonymous"}
      data={data}
      recent={(recent ?? []) as RecentMeeting[]}
      initialThreePs={parseThreePs(threePs?.body ?? "")}
      members={members}
      initialMeetingNotes={scratchNotes?.body ?? ""}
    />
  );
}
