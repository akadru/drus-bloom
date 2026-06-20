import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import SettingsClient, {
  type Org,
  type Membership,
  type Invite,
} from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

type MembershipRow = {
  id: string;
  user_id: string;
  role: "admin" | "member";
  created_at: string;
  profiles:
    | { email: string | null; display_name: string | null }
    | { email: string | null; display_name: string | null }[]
    | null;
};

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id ?? "";

  const { data: meRow } = await supabase
    .from("memberships")
    .select("role")
    .eq("org_id", orgId)
    .eq("user_id", userId)
    .is("archived_at", null)
    .maybeSingle();
  const isAdmin = meRow?.role === "admin";

  const [{ data: org }, { data: memberships }, { data: invites }] = await Promise.all([
    supabase
      .from("organizations")
      .select("id, name, created_at")
      .eq("id", orgId)
      .single(),
    supabase
      .from("memberships")
      .select("id, user_id, role, created_at, profiles!inner(email, display_name)")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("created_at"),
    isAdmin
      ? supabase
          .from("invites")
          .select("id, email, role, token, expires_at, accepted_at, created_at, invited_by")
          .eq("org_id", orgId)
          .is("archived_at", null)
          .is("accepted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Invite[] }),
  ]);

  const flatMemberships: Membership[] = (memberships ?? []).map((row: MembershipRow) => {
    const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      user_id: row.user_id,
      role: row.role,
      created_at: row.created_at,
      email: p?.email ?? null,
      display_name: p?.display_name ?? null,
    };
  });

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("host") ?? "localhost:3000";
  const origin = `${proto}://${host}`;

  return (
    <div className="max-w-4xl space-y-6 reveal">
      <header className="space-y-2">
        <div className="section-label">Workspace</div>
        <h1 className="text-4xl font-bold">Settings</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Org name, members, invites.
        </p>
      </header>

      <SettingsClient
        currentUserId={userId}
        isAdmin={isAdmin}
        origin={origin}
        org={org as Org}
        memberships={flatMemberships}
        invites={(invites ?? []) as Invite[]}
      />
    </div>
  );
}
