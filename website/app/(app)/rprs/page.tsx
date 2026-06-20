import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import RPRSClient, { type CoreValue, type Assessment, type Seat } from "@/components/RPRSClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);

  const [{ data: coreValues }, { data: seats }, { data: assessments }] = await Promise.all([
    supabase
      .from("core_values")
      .select("id, name, description, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("seats")
      .select("id, title, occupant_user_id")
      .eq("org_id", orgId)
      .is("archived_at", null),
    supabase
      .from("rprs_assessments")
      .select("id, person_user_id, seat_id, assessor_user_id, assessment_date, value_ratings, gwc_get, gwc_want, gwc_capacity, notes, created_at")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("assessment_date", { ascending: false }),
  ]);

  return (
    <div className="max-w-5xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 2 — People</div>
        <h1 className="text-4xl font-bold">Right Person Right Seat</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          For each teammate, are they the right person (Core Values fit) and in the right seat (Get it, Want it, Capacity)?
        </p>
      </header>

      <RPRSClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        members={members}
        coreValues={(coreValues ?? []) as CoreValue[]}
        seats={(seats ?? []) as Seat[]}
        initialAssessments={(assessments ?? []) as Assessment[]}
      />
    </div>
  );
}
