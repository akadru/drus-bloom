import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export const ACTIVE_ORG_COOKIE = "active_org_id";

// Stable fake org used in demo/preview mode when there's no Supabase session.
// Real Supabase rows with this id won't exist, so all queries scoped to it
// return empty arrays — the UI renders its empty states.
const DEMO_ORG_ID = "00000000-0000-0000-0000-000000000001";
const DEMO_ORG_NAME = "Preview";

/**
 * Returns the user's active org id, or a demo org id if unauthenticated.
 */
export async function getActiveOrgId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return DEMO_ORG_ID;

  const cookieStore = await cookies();
  const cookieOrgId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;

  if (cookieOrgId) {
    const { data: m } = await supabase
      .from("memberships")
      .select("org_id")
      .eq("org_id", cookieOrgId)
      .eq("user_id", user.id)
      .is("archived_at", null)
      .maybeSingle();
    if (m?.org_id) return m.org_id;
  }

  const { data } = await supabase
    .from("memberships")
    .select("org_id")
    .eq("user_id", user.id)
    .is("archived_at", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return data?.org_id ?? DEMO_ORG_ID;
}

/** Every org the current user is an active member of (plus demo fallback). */
export async function getUserOrgs(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [{ id: DEMO_ORG_ID, name: DEMO_ORG_NAME }];

  const { data } = await supabase
    .from("memberships")
    .select("organizations!inner(id, name, created_at)")
    .eq("user_id", user.id)
    .is("archived_at", null);

  type Row = {
    organizations:
      | { id: string; name: string; created_at: string }
      | { id: string; name: string; created_at: string }[];
  };

  const orgs = ((data ?? []) as Row[])
    .map((r) => (Array.isArray(r.organizations) ? r.organizations[0] : r.organizations))
    .filter(Boolean)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(({ id, name }) => ({ id, name }));

  return orgs.length > 0 ? orgs : [{ id: DEMO_ORG_ID, name: DEMO_ORG_NAME }];
}
