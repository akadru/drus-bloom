"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  orgId: string;
  sectionKey: string;
  initialBody: string;
  placeholder?: string;
};

export default function SectionEditor({ orgId, sectionKey, initialBody, placeholder }: Props) {
  const [body, setBody] = useState(initialBody);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef(initialBody);

  useEffect(() => {
    if (body === lastSaved.current) return;
    if (debounce.current) clearTimeout(debounce.current);
    setStatus("saving");
    debounce.current = setTimeout(async () => {
      const supabase = createClient();
      const { error } = await supabase
        .from("section_content")
        .upsert(
          { org_id: orgId, section_key: sectionKey, body },
          { onConflict: "org_id,section_key" }
        );
      if (error) {
        setStatus("error");
      } else {
        lastSaved.current = body;
        setStatus("saved");
      }
    }, 800);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [body, orgId, sectionKey]);

  return (
    <div className="space-y-2">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder ?? "Start writing..."}
        className="w-full min-h-[400px] bg-transparent border rounded-md p-4 text-base leading-relaxed font-sans"
        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
      />
      <div className="text-xs" style={{ color: "var(--muted)" }}>
        {status === "idle" && "Edits autosave"}
        {status === "saving" && "Saving..."}
        {status === "saved" && "Saved"}
        {status === "error" && "Save failed. Check your connection."}
      </div>
    </div>
  );
}
