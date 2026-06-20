import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import OrgChartClient, { type Seat, type SeatAccountability } from "@/components/OrgChartClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const members = await getOrgMembers(orgId);

  const [{ data: seats }, { data: accountabilities }] = await Promise.all([
    supabase
      .from("seats")
      .select("id, parent_seat_id, title, occupant_user_id, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("seat_accountabilities")
      .select("id, seat_id, text, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
  ]);

  return (
    <div className="max-w-7xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 2 — People</div>
        <h1 className="text-4xl font-bold">Org Chart</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Every seat has one owner. Every owner sees their accountabilities clearly.
        </p>
      </header>

      <OrgChartClient
        orgId={orgId}
        members={members}
        initialSeats={(seats ?? []) as Seat[]}
        initialAccountabilities={(accountabilities ?? []) as SeatAccountability[]}
      />
    </div>
  );
}
