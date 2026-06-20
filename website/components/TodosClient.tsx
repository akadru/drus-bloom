"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import OwnerPicker from "@/components/OwnerPicker";
import type { OrgMember } from "@/lib/orgMembers";

export type Todo = {
  id: string;
  owner_user_id: string | null;
  title: string;
  description: string | null;
  due_at: string | null;
  completed_at: string | null;
  carried_over_count: number;
  created_at: string;
};

type Props = {
  orgId: string;
  currentUserId: string;
  members: OrgMember[];
  initial: Todo[];
};

function defaultDueDate(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
}

export default function TodosClient({ orgId, currentUserId, members, initial }: Props) {
  const [items, setItems] = useState<Todo[]>(initial);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState(defaultDueDate());
  const [ownerId, setOwnerId] = useState<string | null>(currentUserId || null);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function setOwner(t: Todo, owner_user_id: string | null) {
    const prev = items;
    setItems(items.map((i) => (i.id === t.id ? { ...i, owner_user_id } : i)));
    const { error } = await supabase.from("todos").update({ owner_user_id }).eq("id", t.id);
    if (error) setItems(prev);
  }

  async function add() {
    const t = title.trim();
    if (!t) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("todos")
      .insert({ org_id: orgId, owner_user_id: ownerId, title: t, due_at: dueAt || null })
      .select("id, owner_user_id, title, description, due_at, completed_at, carried_over_count, created_at")
      .single();
    setBusy(false);
    if (!error && data) {
      setItems([data as Todo, ...items.filter((i) => !i.completed_at), ...items.filter((i) => i.completed_at)]);
      setTitle("");
      setDueAt(defaultDueDate());
    }
  }

  async function toggleComplete(t: Todo) {
    const completed_at = t.completed_at ? null : new Date().toISOString();
    const prev = items;
    setItems(items.map((i) => (i.id === t.id ? { ...i, completed_at } : i)));
    const { error } = await supabase.from("todos").update({ completed_at }).eq("id", t.id);
    if (error) setItems(prev);
  }

  async function archive(id: string) {
    const prev = items;
    setItems(items.filter((i) => i.id !== id));
    const { error } = await supabase
      .from("todos")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    if (error) setItems(prev);
  }

  const open = items.filter((i) => !i.completed_at);
  const done = items.filter((i) => i.completed_at);

  return (
    <div className="space-y-6">
      <div
        className="rounded-md border p-4 space-y-3"
        style={{ borderColor: "var(--border)", background: "var(--card)" }}
      >
        <div className="flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="New to-do..."
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <OwnerPicker
            members={members}
            value={ownerId}
            onChange={setOwnerId}
            className="bg-transparent border rounded-md px-2 py-2 text-sm"
          />
          <input
            type="date"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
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
        <div className="section-label">Open ({open.length})</div>
        {open.length === 0 && (
          <div className="text-sm" style={{ color: "var(--muted)" }}>Nothing open.</div>
        )}
        {open.map((t) => (
          <TodoRow key={t.id} t={t} members={members} onToggle={toggleComplete} onOwner={setOwner} onArchive={archive} />
        ))}
      </section>

      {done.length > 0 && (
        <section className="space-y-2">
          <div className="section-label">Done ({done.length})</div>
          {done.map((t) => (
            <TodoRow key={t.id} t={t} members={members} onToggle={toggleComplete} onOwner={setOwner} onArchive={archive} />
          ))}
        </section>
      )}
    </div>
  );
}

function TodoRow({
  t,
  members,
  onToggle,
  onOwner,
  onArchive,
}: {
  t: Todo;
  members: OrgMember[];
  onToggle: (t: Todo) => void;
  onOwner: (t: Todo, userId: string | null) => void;
  onArchive: (id: string) => void;
}) {
  const overdue = t.due_at && !t.completed_at && t.due_at < new Date().toISOString().slice(0, 10);
  return (
    <div
      className="flex items-center gap-3 rounded-md border p-3"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <input
        type="checkbox"
        checked={!!t.completed_at}
        onChange={() => onToggle(t)}
        className="h-4 w-4"
      />
      <span
        className="flex-1 text-sm"
        style={{
          color: t.completed_at ? "var(--muted)" : "var(--fg)",
          textDecoration: t.completed_at ? "line-through" : "none",
        }}
      >
        {t.title}
      </span>
      <OwnerPicker members={members} value={t.owner_user_id} onChange={(uid) => onOwner(t, uid)} />
      {t.due_at && (
        <span
          className="text-xs"
          style={{ color: overdue ? "var(--danger)" : "var(--muted)" }}
        >
          {t.due_at}
        </span>
      )}
      <button
        onClick={() => onArchive(t.id)}
        className="text-xs"
        style={{ color: "var(--muted)" }}
        title="Archive"
      >
        ✕
      </button>
    </div>
  );
}
