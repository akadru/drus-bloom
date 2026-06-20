import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import HeadlinesClient, { type Headline } from "@/components/HeadlinesClient";

export const dynamic = "force-dynamic";

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase
    .from("headlines")
    .select("id, kind, body, author_user_id, shared_in_meeting_at, created_at")
    .eq("org_id", orgId)
    .is("archived_at", null)
    .order("created_at", { ascending: false });

  return (
    <div className="max-w-3xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Essential 3 — Meetings</div>
        <h1 className="text-4xl font-bold">Headlines</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Customer and employee good-news shared in the weekly meeting.
        </p>
      </header>

      <HeadlinesClient
        orgId={orgId}
        currentUserId={user?.id ?? ""}
        initial={(data ?? []) as Headline[]}
      />
    </div>
  );
}
