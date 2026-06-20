"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Headline = {
  id: string;
  kind: "customer" | "employee";
  body: string;
  author_user_id: string | null;
  shared_in_meeting_at: string | null;
  created_at: string;
};

type Props = {
  orgId: string;
  currentUserId: string;
  initial: Headline[];
};

export default function HeadlinesClient({ orgId, currentUserId, initial }: Props) {
  const [items, setItems] = useState<Headline[]>(initial);
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"customer" | "employee">("customer");
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function add() {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("headlines")
      .insert({ org_id: orgId, author_user_id: currentUserId, kind, body: text })
      .select("id, kind, body, author_user_id, shared_in_meeting_at, created_at")
      .single();
    setBusy(false);
    if (!error && data) {
      setItems([data as Headline, ...items]);
      setBody("");
    }
  }

  async function archive(id: string) {
    const prev = items;
    setItems(items.filter((i) => i.id !== id));
    const { error } = await supabase
      .from("headlines")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    if (error) setItems(prev);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="flex gap-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as "customer" | "employee")}
            className="bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          >
            <option value="customer" className="bg-black">Customer</option>
            <option value="employee" className="bg-black">Employee</option>
          </select>
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="Share a headline..."
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <button
            onClick={add}
            disabled={busy || !body.trim()}
            className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Add
          </button>
        </div>
      </div>

      <ul className="space-y-2">
        {items.length === 0 && (
          <li className="text-sm" style={{ color: "var(--muted)" }}>No headlines yet.</li>
        )}
        {items.map((h) => (
          <li
            key={h.id}
            className="flex items-start gap-3 rounded-md border p-3"
            style={{ borderColor: "var(--border)", background: "var(--card)" }}
          >
            <span
              className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded"
              style={{
                color: h.kind === "customer" ? "var(--on-accent)" : "var(--fg)",
                background: h.kind === "customer" ? "var(--success)" : "var(--accent-secondary)",
              }}
            >
              {h.kind}
            </span>
            <span className="flex-1 text-sm leading-relaxed">{h.body}</span>
            <button
              onClick={() => archive(h.id)}
              className="text-xs"
              style={{ color: "var(--muted)" }}
              title="Archive"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
