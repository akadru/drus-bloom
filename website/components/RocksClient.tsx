"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import OwnerPicker from "@/components/OwnerPicker";
import type { OrgMember } from "@/lib/orgMembers";

export type Rock = {
  id: string;
  owner_user_id: string | null;
  title: string;
  description: string | null;
  status: "on_track" | "off_track" | "done";
  quarter: string;
  due_at: string | null;
  is_company_rock: boolean;
  sort_order: number;
  created_at: string;
};

type Props = {
  orgId: string;
  currentUserId: string;
  quarter: string;
  members: OrgMember[];
  initial: Rock[];
};

const STATUS_LABEL: Record<Rock["status"], string> = {
  on_track: "On Track",
  off_track: "Off Track",
  done: "Done",
};
const STATUS_COLOR: Record<Rock["status"], string> = {
  on_track: "var(--success)",
  off_track: "var(--warning)",
  done: "var(--accent)",
};

export default function RocksClient({ orgId, currentUserId, quarter, members, initial }: Props) {
  const [items, setItems] = useState<Rock[]>(initial);
  const [title, setTitle] = useState("");
  const [isCompany, setIsCompany] = useState(false);
  const [ownerId, setOwnerId] = useState<string | null>(currentUserId || null);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function setOwner(rock: Rock, owner_user_id: string | null) {
    const prev = items;
    setItems(items.map((r) => (r.id === rock.id ? { ...r, owner_user_id } : r)));
    const { error } = await supabase
      .from("quarterly_priorities")
      .update({ owner_user_id })
      .eq("id", rock.id);
    if (error) setItems(prev);
  }

  async function add() {
    const t = title.trim();
    if (!t) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("quarterly_priorities")
      .insert({
        org_id: orgId,
        owner_user_id: ownerId,
        title: t,
        quarter,
        is_company_rock: isCompany,
        sort_order: items.length,
      })
      .select("id, owner_user_id, title, description, status, quarter, due_at, is_company_rock, sort_order, created_at")
      .single();
    setBusy(false);
    if (!error && data) {
      setItems([...items, data as Rock]);
      setTitle("");
      setIsCompany(false);
    }
  }

  async function setStatus(rock: Rock, status: Rock["status"]) {
    const prev = items;
    setItems(items.map((r) => (r.id === rock.id ? { ...r, status } : r)));
    const { error } = await supabase
      .from("quarterly_priorities")
      .update({ status })
      .eq("id", rock.id);
    if (error) setItems(prev);
  }

  async function archive(id: string) {
    const prev = items;
    setItems(items.filter((r) => r.id !== id));
    const { error } = await supabase
      .from("quarterly_priorities")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    if (error) setItems(prev);
  }

  const company = items.filter((r) => r.is_company_rock);
  const individual = items.filter((r) => !r.is_company_rock);

  return (
    <div className="space-y-6">
      <div className="text-sm" style={{ color: "var(--muted)" }}>
        Quarter: <span style={{ color: "var(--fg)" }}>{quarter}</span>
      </div>

      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="New rock..."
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
            <input type="checkbox" checked={isCompany} onChange={(e) => setIsCompany(e.target.checked)} />
            Company rock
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

      {company.length > 0 && (
        <section className="space-y-2">
          <div className="section-label">Company Rocks ({company.length})</div>
          {company.map((r) => <RockRow key={r.id} r={r} members={members} onStatus={setStatus} onOwner={setOwner} onArchive={archive} />)}
        </section>
      )}

      <section className="space-y-2">
        <div className="section-label">Individual Rocks ({individual.length})</div>
        {individual.length === 0 && (
          <div className="text-sm" style={{ color: "var(--muted)" }}>None yet.</div>
        )}
        {individual.map((r) => <RockRow key={r.id} r={r} members={members} onStatus={setStatus} onOwner={setOwner} onArchive={archive} />)}
      </section>
    </div>
  );
}

function RockRow({
  r,
  members,
  onStatus,
  onOwner,
  onArchive,
}: {
  r: Rock;
  members: OrgMember[];
  onStatus: (r: Rock, s: Rock["status"]) => void;
  onOwner: (r: Rock, userId: string | null) => void;
  onArchive: (id: string) => void;
}) {
  return (
    <div
      className="flex items-center gap-3 rounded-md border p-3"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <span
        className="h-2.5 w-2.5 rounded-full shrink-0"
        style={{ background: STATUS_COLOR[r.status] }}
        title={STATUS_LABEL[r.status]}
      />
      <span className="flex-1 text-sm" style={{ textDecoration: r.status === "done" ? "line-through" : "none" }}>
        {r.title}
      </span>
      <OwnerPicker members={members} value={r.owner_user_id} onChange={(uid) => onOwner(r, uid)} />
      <select
        value={r.status}
        onChange={(e) => onStatus(r, e.target.value as Rock["status"])}
        className="bg-transparent border rounded-md px-2 py-1 text-xs"
        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
      >
        <option value="on_track" className="bg-black">On Track</option>
        <option value="off_track" className="bg-black">Off Track</option>
        <option value="done" className="bg-black">Done</option>
      </select>
      <button
        onClick={() => onArchive(r.id)}
        className="text-xs"
        style={{ color: "var(--muted)" }}
        title="Archive"
      >
        ✕
      </button>
    </div>
  );
}
