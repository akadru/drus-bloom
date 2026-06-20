import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import ProcessesClient, { type Process, type ProcessStep } from "@/components/ProcessesClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);

  const [{ data: processes }, { data: steps }] = await Promise.all([
    supabase
      .from("processes")
      .select("id, name, description, owner_user_id, sort_order, updated_at")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("process_steps")
      .select("id, process_id, title, body, position")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("position"),
  ]);

  return (
    <div className="max-w-7xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 7 — Process</div>
        <h1 className="text-4xl font-bold">Process Library</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          The core processes the team runs on. Documented, owned, ready for new hires.
        </p>
      </header>

      <ProcessesClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        members={members}
        initialProcesses={(processes ?? []) as Process[]}
        initialSteps={(steps ?? []) as ProcessStep[]}
      />
    </div>
  );
}
