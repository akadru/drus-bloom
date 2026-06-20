import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import { currentQuarter } from "@/lib/dates";
import RocksClient, { type Rock } from "@/components/RocksClient";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const params = await searchParams;
  const quarter = params.q || currentQuarter();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);
  const { data } = await supabase
    .from("quarterly_priorities")
    .select("id, owner_user_id, title, description, status, quarter, due_at, is_company_rock, sort_order, created_at")
    .eq("org_id", orgId)
    .eq("quarter", quarter)
    .is("archived_at", null)
    .order("is_company_rock", { ascending: false })
    .order("sort_order", { ascending: true });

  return (
    <div className="max-w-4xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 1 — Growth Plan</div>
        <h1 className="text-4xl font-bold">Quarterly Priorities</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          The 90-day commitments. On Track / Off Track / Done.
        </p>
      </header>

      <RocksClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        quarter={quarter}
        members={members}
        initial={(data ?? []) as Rock[]}
      />
    </div>
  );
}
