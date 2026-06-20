import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import ReviewsClient, { type Cycle, type Session } from "@/components/ReviewsClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);

  const [{ data: cycles }, { data: sessions }] = await Promise.all([
    supabase
      .from("one_on_one_cycles")
      .select("id, name, quarter_start, due_date, self_eval_enabled, manager_questionnaire_enabled, email_notify, status, created_by, created_at")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("quarter_start", { ascending: false }),
    supabase
      .from("one_on_one_sessions")
      .select("id, cycle_id, reviewer_user_id, reviewee_user_id, status, self_eval_notes, manager_notes, shared_notes, completed_at")
      .eq("org_id", orgId)
      .is("archived_at", null),
  ]);

  return (
    <div className="max-w-6xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 2 — People</div>
        <h1 className="text-4xl font-bold">Quarterly 1:1</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          A structured quarterly conversation with every team member.
        </p>
      </header>

      <ReviewsClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        members={members}
        initialCycles={(cycles ?? []) as Cycle[]}
        initialSessions={(sessions ?? []) as Session[]}
      />
    </div>
  );
}
