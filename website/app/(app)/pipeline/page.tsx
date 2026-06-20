import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { getOrgMembers } from "@/lib/orgMembers";
import PipelineClient, { type Deal } from "@/components/PipelineClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const members = await getOrgMembers(orgId);

  const { data } = await supabase
    .from("deals")
    .select("id, name, account, stage, amount, currency, owner_user_id, expected_close_date, probability, notes, sort_order, won_at, lost_at, lost_reason, created_at")
    .eq("org_id", orgId)
    .is("archived_at", null)
    .order("sort_order");

  return (
    <div className="max-w-[1400px] space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 5 — Customer &amp; Markets</div>
        <h1 className="text-4xl font-bold">Sales Pipeline</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Every active opportunity, where it sits in the funnel, and what it&apos;s worth.
        </p>
      </header>

      <PipelineClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        members={members}
        initialDeals={(data ?? []) as Deal[]}
      />
    </div>
  );
}
