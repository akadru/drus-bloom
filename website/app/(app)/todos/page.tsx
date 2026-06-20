import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import TodosClient, { type Todo } from "@/components/TodosClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);
  const { data } = await supabase
    .from("todos")
    .select("id, owner_user_id, title, description, due_at, completed_at, carried_over_count, created_at")
    .eq("org_id", orgId)
    .is("archived_at", null)
    .order("completed_at", { ascending: true, nullsFirst: true })
    .order("due_at", { ascending: true, nullsFirst: false });

  return (
    <div className="max-w-3xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 6 — Issues</div>
        <h1 className="text-4xl font-bold">To-Dos</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Seven-day commitments captured during the weekly meeting.
        </p>
      </header>

      <TodosClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        members={members}
        initial={(data ?? []) as Todo[]}
      />
    </div>
  );
}
