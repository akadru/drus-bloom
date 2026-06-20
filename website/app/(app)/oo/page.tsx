import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import OOItemsClient, { type OOItem } from "@/components/OOItemsClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);
  const { data } = await supabase
    .from("oo_items")
    .select("id, owner_user_id, title, description, phase, is_long_term, priority, solved_at, root_cause, options, decision, solution_notes, created_at")
    .eq("org_id", orgId)
    .is("archived_at", null)
    .order("priority", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <div className="max-w-4xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 6 — O&O</div>
        <h1 className="text-4xl font-bold">Obstacles & Opportunities</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Discover, Discuss, Decide. Short-term items are reviewed weekly; long-term sit in the parking lot.
        </p>
      </header>

      <OOItemsClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        members={members}
        initial={(data ?? []) as OOItem[]}
      />
    </div>
  );
}
