import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import { currentQuarter } from "@/lib/dates";
import GrowthPlanClient, { type PlanCoreValue, PLAN_KEYS } from "@/components/GrowthPlanClient";

export const dynamic = "force-dynamic";

type Rock = { id: string; title: string; status: "on_track" | "off_track" | "done"; is_company_rock: boolean };

export default async function Page() {
  const orgId = await getActiveOrgId();
  if (!orgId) return <div className="max-w-3xl">Join an organization first.</div>;

  const supabase = await createClient();
  const [{ data: sections }, { data: coreValues }, { data: rocks }] = await Promise.all([
    supabase
      .from("section_content")
      .select("section_key, body")
      .eq("org_id", orgId)
      .in("section_key", PLAN_KEYS),
    supabase
      .from("core_values")
      .select("id, name, description, sort_order")
      .eq("org_id", orgId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("quarterly_priorities")
      .select("id, title, status, is_company_rock")
      .eq("org_id", orgId)
      .eq("quarter", currentQuarter())
      .is("archived_at", null)
      .order("is_company_rock", { ascending: false })
      .order("sort_order"),
  ]);

  const initialSections: Record<string, string> = {};
  for (const s of sections ?? []) initialSections[s.section_key] = s.body ?? "";

  return (
    <GrowthPlanClient
      orgId={orgId}
      quarter={currentQuarter()}
      initialSections={initialSections}
      initialCoreValues={(coreValues ?? []) as PlanCoreValue[]}
      quarterlyPriorities={(rocks ?? []) as Rock[]}
    />
  );
}
