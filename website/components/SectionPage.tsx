import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId } from "@/lib/orgContext";
import SectionEditor from "@/components/SectionEditor";

type Props = {
  sectionKey: string;
  essential?: string;
  title: string;
  description?: string;
  placeholder?: string;
};

export default async function SectionPage({
  sectionKey,
  essential,
  title,
  description,
  placeholder,
}: Props) {
  const orgId = await getActiveOrgId();

  if (!orgId) {
    return (
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold mb-2">{title}</h1>
        <p style={{ color: "var(--muted)" }}>
          You are not yet a member of any organization. Ask an admin for an invite, or run the
          bootstrap SQL to create your first org.
        </p>
      </div>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("section_content")
    .select("body")
    .eq("org_id", orgId)
    .eq("section_key", sectionKey)
    .maybeSingle();

  return (
    <div className="max-w-3xl space-y-6 reveal">
      <header className="space-y-2">
        {essential && <div className="section-label">{essential}</div>}
        <h1 className="text-4xl font-bold">{title}</h1>
        {description && (
          <p className="text-base" style={{ color: "var(--muted)" }}>
            {description}
          </p>
        )}
      </header>

      <SectionEditor
        orgId={orgId}
        sectionKey={sectionKey}
        initialBody={data?.body ?? ""}
        placeholder={placeholder}
      />
    </div>
  );
}
