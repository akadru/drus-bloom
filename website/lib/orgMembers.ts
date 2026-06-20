import { createClient } from "@/lib/supabase/server";

export type OrgMember = {
  user_id: string;
  email: string | null;
  display_name: string | null;
};

/** Returns all active members of an org with their profile info. */
export async function getOrgMembers(orgId: string): Promise<OrgMember[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("user_id, profiles!inner(email, display_name)")
    .eq("org_id", orgId)
    .is("archived_at", null);

  return (data ?? []).map((row: { user_id: string; profiles: { email: string | null; display_name: string | null } | { email: string | null; display_name: string | null }[] }) => {
    const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      user_id: row.user_id,
      email: p?.email ?? null,
      display_name: p?.display_name ?? null,
    };
  });
}

export function memberLabel(m: OrgMember): string {
  return m.display_name || m.email || m.user_id.slice(0, 8);
}
