"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import OwnerPicker from "@/components/OwnerPicker";
import type { OrgMember } from "@/lib/orgMembers";

export type OOItem = {
  id: string;
  owner_user_id: string | null;
  title: string;
  description: string | null;
  phase: "discover" | "discuss" | "decide" | "solved" | "dropped";
  is_long_term: boolean;
  priority: number;
  solved_at: string | null;
  root_cause: string | null;
  options: string | null;
  decision: string | null;
  solution_notes: string | null;
  created_at: string;
};

type Props = {
  orgId: string;
  currentUserId: string;
  members: OrgMember[];
  initial: OOItem[];
};

const PHASE_ORDER: OOItem["phase"][] = ["discover", "discuss", "decide", "solved"];
const PHASE_LABEL: Record<OOItem["phase"], string> = {
  discover: "Discover",
  discuss: "Discuss",
  decide: "Decide",
  solved: "Solved",
  dropped: "Dropped",
};
const PHASE_COLOR: Record<OOItem["phase"], string> = {
  discover: "var(--accent-secondary)",
  discuss: "var(--accent)",
  decide: "var(--warning)",
  solved: "var(--success)",
  dropped: "var(--muted)",
};
const ACTIVE_PHASES: OOItem["phase"][] = ["discover", "discuss", "decide"];

const SELECT_COLS =
  "id, owner_user_id, title, description, phase, is_long_term, priority, solved_at, root_cause, options, decision, solution_notes, created_at";

export default function OOItemsClient({ orgId, currentUserId, members, initial }: Props) {
  const [items, setItems] = useState<OOItem[]>(initial);
  const [title, setTitle] = useState("");
  const [longTerm, setLongTerm] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(currentUserId || null);
  const [tab, setTab] = useState<"short" | "long">("short");
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function setOwner(item: OOItem, owner_user_id: string | null) {
    const prev = items;
    setItems(items.map((i) => (i.id === item.id ? { ...i, owner_user_id } : i)));
    const { error } = await supabase.from("oo_items").update({ owner_user_id }).eq("id", item.id);
    if (error) setItems(prev);
  }

  async function add() {
    const t = title.trim();
    if (!t) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("oo_items")
      .insert({
        org_id: orgId,
        owner_user_id: ownerId,
        title: t,
        is_long_term: longTerm,
      })
      .select(SELECT_COLS)
      .single();
    setBusy(false);
    if (!error && data) {
      setItems([data as OOItem, ...items]);
      setTitle("");
    }
  }

  async function setPhase(item: OOItem, phase: OOItem["phase"], decision?: string) {
    const patch: Partial<OOItem> = {
      phase,
      solved_at: ACTIVE_PHASES.includes(phase) ? null : new Date().toISOString(),
      ...(decision !== undefined ? { decision } : {}),
    };
    const prev = items;
    setItems(items.map((i) => (i.id === item.id ? { ...i, ...patch } : i)));
    const { error } = await supabase.from("oo_items").update(patch).eq("id", item.id);
    if (error) setItems(prev);
  }

  async function archive(id: string) {
    const prev = items;
    setItems(items.filter((i) => i.id !== id));
    const { error } = await supabase
      .from("oo_items")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    if (error) setItems(prev);
  }

  async function bumpPriority(item: OOItem, delta: number) {
    const priority = item.priority + delta;
    const prev = items;
    setItems(items.map((i) => (i.id === item.id ? { ...i, priority } : i)));
    const { error } = await supabase.from("oo_items").update({ priority }).eq("id", item.id);
    if (error) setItems(prev);
  }

  const visible = items.filter((i) => i.is_long_term === (tab === "long"));
  const open = visible
    .filter((i) => ACTIVE_PHASES.includes(i.phase))
    .sort((a, b) => b.priority - a.priority);
  const closed = visible.filter((i) => !ACTIVE_PHASES.includes(i.phase));

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <TabBtn active={tab === "short"} onClick={() => setTab("short")}>
          Short-term ({items.filter((i) => !i.is_long_term && ACTIVE_PHASES.includes(i.phase)).length})
        </TabBtn>
        <TabBtn active={tab === "long"} onClick={() => setTab("long")}>
          Long-term ({items.filter((i) => i.is_long_term && ACTIVE_PHASES.includes(i.phase)).length})
        </TabBtn>
      </div>

      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="Add to O&O..."
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <OwnerPicker
            members={members}
            value={ownerId}
            onChange={setOwnerId}
            className="bg-transparent border rounded-md px-2 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
            <input type="checkbox" checked={longTerm} onChange={(e) => setLongTerm(e.target.checked)} />
            Long-term
          </label>
          <button
            onClick={add}
            disabled={busy || !title.trim()}
            className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Add
          </button>
        </div>
      </div>

      <section className="space-y-2">
        <div className="section-label">Open ({open.length}) — sorted by priority</div>
        {open.length === 0 && <div className="text-sm" style={{ color: "var(--muted)" }}>No open items.</div>}
        {open.map((i) => (
          <OORow key={i.id} item={i} members={members} onPhase={setPhase} onOwner={setOwner} onArchive={archive} onBump={bumpPriority} />
        ))}
      </section>

      {closed.length > 0 && (
        <section className="space-y-2">
          <div className="section-label">Solved / Dropped ({closed.length})</div>
          {closed.map((i) => (
            <OORow key={i.id} item={i} members={members} onPhase={setPhase} onOwner={setOwner} onArchive={archive} onBump={bumpPriority} />
          ))}
        </section>
      )}
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-md text-xs font-bold border"
      style={{
        borderColor: active ? "var(--accent)" : "var(--border)",
        color: active ? "var(--accent)" : "var(--fg)",
        background: "transparent",
      }}
    >
      {children}
    </button>
  );
}

function OORow({
  item,
  members,
  onPhase,
  onOwner,
  onArchive,
  onBump,
}: {
  item: OOItem;
  members: OrgMember[];
  onPhase: (i: OOItem, phase: OOItem["phase"], decision?: string) => void;
  onOwner: (i: OOItem, userId: string | null) => void;
  onArchive: (id: string) => void;
  onBump: (i: OOItem, delta: number) => void;
}) {
  const [decisionDraft, setDecisionDraft] = useState(item.decision ?? item.solution_notes ?? "");
  const [showDecide, setShowDecide] = useState(false);
  const isClosed = !ACTIVE_PHASES.includes(item.phase);

  return (
    <div
      className="rounded-md border p-3 space-y-2"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex items-center gap-3">
        <div className="flex flex-col gap-0.5">
          <button onClick={() => onBump(item, 1)} className="text-xs leading-none" style={{ color: "var(--muted)" }}>▲</button>
          <span className="text-xs text-center" style={{ color: "var(--muted)" }}>{item.priority}</span>
          <button onClick={() => onBump(item, -1)} className="text-xs leading-none" style={{ color: "var(--muted)" }}>▼</button>
        </div>

        <span
          className="flex-1 text-sm"
          style={{
            color: isClosed ? "var(--muted)" : "var(--fg)",
            textDecoration: item.phase === "solved" || item.phase === "dropped" ? "line-through" : "none",
          }}
        >
          {item.title}
        </span>

        <select
          value={item.phase}
          onChange={(e) => onPhase(item, e.target.value as OOItem["phase"])}
          className="bg-transparent border rounded-md px-2 py-1 text-xs"
          style={{ borderColor: "var(--border)", color: PHASE_COLOR[item.phase] }}
        >
          {(Object.keys(PHASE_LABEL) as OOItem["phase"][]).map((p) => (
            <option key={p} value={p} className="bg-black">{PHASE_LABEL[p]}</option>
          ))}
        </select>

        <OwnerPicker members={members} value={item.owner_user_id} onChange={(uid) => onOwner(item, uid)} />

        {!isClosed && (
          <button
            onClick={() => setShowDecide(!showDecide)}
            className="text-xs px-2 py-1 rounded border"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          >
            Decide
          </button>
        )}

        <button
          onClick={() => onArchive(item.id)}
          className="text-xs"
          style={{ color: "var(--muted)" }}
          title="Archive"
        >
          ✕
        </button>
      </div>

      {showDecide && (
        <div className="flex gap-2 pl-9">
          <input
            value={decisionDraft}
            onChange={(e) => setDecisionDraft(e.target.value)}
            placeholder="Decision / next action..."
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-xs"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <button
            onClick={() => {
              onPhase(item, "solved", decisionDraft);
              setShowDecide(false);
            }}
            className="px-3 py-1 rounded text-xs font-bold"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Mark solved
          </button>
        </div>
      )}

      {isClosed && (item.decision || item.solution_notes) && (
        <div className="text-xs pl-9" style={{ color: "var(--muted)" }}>↳ {item.decision || item.solution_notes}</div>
      )}
    </div>
  );
}
