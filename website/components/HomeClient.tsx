"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { type Cadence, formatPeriod } from "@/lib/dates";

type CoreValue = { id: string; name: string; description: string | null; sort_order: number };
type Rock = { id: string; title: string; status: "on_track" | "off_track" | "done"; quarter: string; is_company_rock: boolean; due_at: string | null };
type Todo = { id: string; title: string; due_at: string | null; completed_at: string | null };
type Metric = {
  id: string;
  name: string;
  unit: string | null;
  target_op: "gte" | "lte" | "eq" | "between";
  target_value: number | null;
  target_value_max: number | null;
  cadence: Cadence;
};
type Score = { id: string; metric_id: string; period_start: string; value: number | null };
type PrivateNote = { id: string; body: string; pinned: boolean; updated_at: string };

export type HomeData = {
  quarter: string;
  anchorsByCadence: Record<Cadence, string[]>;
  coreValues: CoreValue[];
  myRocks: Rock[];
  myTodos: Todo[];
  myMetrics: Metric[];
  myScores: Score[];
  privateNotes: PrivateNote[];
};

type Props = {
  orgId: string;
  currentUserId: string;
  displayName: string;
  data: HomeData;
};

export default function HomeClient({ orgId, currentUserId, displayName, data }: Props) {
  return (
    <div className="space-y-6 reveal max-w-7xl">
      <header className="space-y-1">
        <h1 className="text-4xl font-bold">Welcome back, {displayName}</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Your week at a glance.
        </p>
      </header>

      <NextMeetingCard />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
        <KPIsTile data={data} />
        <PrioritiesTile rocks={data.myRocks} quarter={data.quarter} />
        <TodosTile orgId={orgId} currentUserId={currentUserId} initial={data.myTodos} />
        <CoreValuesTile values={data.coreValues} />
        <PrivateNotesTile orgId={orgId} currentUserId={currentUserId} initial={data.privateNotes} />
      </div>
    </div>
  );
}

/* ───── Tile primitive ───── */

function Tile({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border p-4 space-y-3 ${className ?? ""}`}
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ───── Next meeting ───── */

function NextMeetingCard() {
  return (
    <Link
      href="/meetings/bloom-weekly"
      className="block rounded-lg border p-4 hover:opacity-90 transition-opacity"
      style={{
        borderColor: "var(--accent)",
        background: "linear-gradient(135deg, var(--xood-deep-blue), var(--xood-blue))",
      }}
    >
      <div className="text-[10px] uppercase tracking-wider font-bold opacity-80" style={{ color: "var(--xood-white)" }}>
        Next meeting
      </div>
      <div className="text-lg font-bold mt-1" style={{ color: "var(--xood-white)" }}>
        Bloom Weekly
      </div>
      <div className="text-xs opacity-80 mt-0.5" style={{ color: "var(--xood-white)" }}>
        Open the live agenda
      </div>
    </Link>
  );
}

/* ───── KPIs ───── */

const CADENCE_LABEL: Record<Cadence, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
};

function isOnTarget(m: Metric, v: number | null | undefined): boolean | null {
  if (v == null || m.target_value == null) return null;
  switch (m.target_op) {
    case "gte": return v >= m.target_value;
    case "lte": return v <= m.target_value;
    case "eq":  return v === m.target_value;
    case "between":
      return m.target_value_max != null && v >= m.target_value && v <= m.target_value_max;
  }
}

function KPIsTile({ data }: { data: HomeData }) {
  const cadences: Cadence[] = ["daily", "weekly", "monthly", "quarterly"];
  // Pick the first cadence that has metrics, else weekly.
  const defaultCadence = cadences.find((c) => data.myMetrics.some((m) => m.cadence === c)) ?? "weekly";
  const [cadence, setCadence] = useState<Cadence>(defaultCadence);

  const metrics = data.myMetrics.filter((m) => m.cadence === cadence);
  const anchors = data.anchorsByCadence[cadence];
  const scoreMap = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const s of data.myScores) m.set(`${s.metric_id}|${s.period_start}`, s.value);
    return m;
  }, [data.myScores]);

  return (
    <Tile
      title="My KPIs"
      action={
        <Link href="/scorecard" className="text-xs" style={{ color: "var(--accent-secondary)" }}>
          Scorecard →
        </Link>
      }
      className="xl:col-span-2"
    >
      <div className="flex gap-1">
        {cadences.map((c) => (
          <button
            key={c}
            onClick={() => setCadence(c)}
            className="px-2 py-1 rounded text-[11px] font-bold"
            style={{
              background: cadence === c ? "var(--accent)" : "transparent",
              color: cadence === c ? "var(--on-accent)" : "var(--muted)",
            }}
          >
            {CADENCE_LABEL[c]}
          </button>
        ))}
      </div>

      {metrics.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          No {CADENCE_LABEL[cadence].toLowerCase()} KPIs assigned to you.{" "}
          <Link href="/scorecard" style={{ color: "var(--accent-secondary)" }}>Add one →</Link>
        </p>
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left" style={{ color: "var(--muted)" }}>
                <th className="px-1 py-1 font-bold">Metric</th>
                <th className="px-1 py-1 font-bold whitespace-nowrap">Target</th>
                {anchors.map((a) => (
                  <th key={a} className="px-1 py-1 font-bold text-center whitespace-nowrap">
                    {formatPeriod(cadence, a)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="px-1 py-1.5 font-bold">
                    {m.name}{m.unit && <span className="font-normal" style={{ color: "var(--muted)" }}> ({m.unit})</span>}
                  </td>
                  <td className="px-1 py-1.5 whitespace-nowrap" style={{ color: "var(--muted)" }}>
                    {m.target_value != null ? `${m.target_op === "gte" ? "≥" : m.target_op === "lte" ? "≤" : m.target_op === "eq" ? "=" : "↔"} ${m.target_value}` : "—"}
                  </td>
                  {anchors.map((a) => {
                    const v = scoreMap.get(`${m.id}|${a}`);
                    const ok = isOnTarget(m, v);
                    return (
                      <td
                        key={a}
                        className="px-1 py-1.5 text-center tabular-nums"
                        style={{ color: ok === false ? "var(--danger)" : ok === true ? "var(--accent)" : "var(--muted)" }}
                      >
                        {v ?? "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Tile>
  );
}

/* ───── Quarterly Priorities ───── */

const STATUS_DOT: Record<Rock["status"], string> = {
  on_track: "var(--success)",
  off_track: "var(--warning)",
  done: "var(--accent)",
};
const STATUS_LABEL: Record<Rock["status"], string> = {
  on_track: "On Track",
  off_track: "Off Track",
  done: "Done",
};

function PrioritiesTile({ rocks, quarter }: { rocks: Rock[]; quarter: string }) {
  return (
    <Tile
      title="My Quarterly Priorities"
      action={
        <Link href="/priorities" className="text-xs" style={{ color: "var(--accent-secondary)" }}>
          All →
        </Link>
      }
    >
      <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>{quarter}</div>
      {rocks.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          No priorities assigned to you this quarter.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rocks.map((r) => (
            <li key={r.id} className="flex items-center gap-2 text-sm">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ background: STATUS_DOT[r.status] }} />
              <span className="flex-1" style={{ textDecoration: r.status === "done" ? "line-through" : "none" }}>
                {r.title}
              </span>
              <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                {STATUS_LABEL[r.status]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/* ───── To-Dos ───── */

function TodosTile({ orgId, currentUserId, initial }: { orgId: string; currentUserId: string; initial: Todo[] }) {
  const [items, setItems] = useState<Todo[]>(initial);
  const [tab, setTab] = useState<"active" | "done">("active");
  const [title, setTitle] = useState("");
  const supabase = createClient();

  async function add() {
    const t = title.trim();
    if (!t) return;
    const due_at = (() => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + 7);
      return d.toISOString().slice(0, 10);
    })();
    const { data, error } = await supabase
      .from("todos")
      .insert({ org_id: orgId, owner_user_id: currentUserId, title: t, due_at })
      .select("id, title, due_at, completed_at")
      .single();
    if (!error && data) {
      setItems([data as Todo, ...items]);
      setTitle("");
    }
  }
  async function toggle(t: Todo) {
    const completed_at = t.completed_at ? null : new Date().toISOString();
    setItems(items.map((i) => (i.id === t.id ? { ...i, completed_at } : i)));
    await supabase.from("todos").update({ completed_at }).eq("id", t.id);
  }

  const active = items.filter((i) => !i.completed_at);
  const done = items.filter((i) => i.completed_at);
  const visible = tab === "active" ? active : done;

  return (
    <Tile
      title="My To-Dos"
      action={
        <Link href="/todos" className="text-xs" style={{ color: "var(--accent-secondary)" }}>
          All →
        </Link>
      }
    >
      <div className="flex gap-1">
        <TileTab active={tab === "active"} onClick={() => setTab("active")}>
          Active ({active.length})
        </TileTab>
        <TileTab active={tab === "done"} onClick={() => setTab("done")}>
          Done ({done.length})
        </TileTab>
      </div>

      <div className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Quick add a to-do..."
          className="flex-1 bg-transparent border rounded-md px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </div>

      {visible.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          {tab === "active" ? "Nothing to do." : "Nothing finished yet."}
        </p>
      ) : (
        <ul className="space-y-1">
          {visible.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!t.completed_at}
                onChange={() => toggle(t)}
                className="h-3.5 w-3.5"
              />
              <span
                className="flex-1"
                style={{
                  color: t.completed_at ? "var(--muted)" : "var(--fg)",
                  textDecoration: t.completed_at ? "line-through" : "none",
                }}
              >
                {t.title}
              </span>
              {t.due_at && (
                <span className="text-[10px]" style={{ color: "var(--muted)" }}>
                  {t.due_at}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/* ───── Core Values ───── */

function CoreValuesTile({ values }: { values: CoreValue[] }) {
  return (
    <Tile
      title="Core Values"
      action={
        <Link href="/plan" className="text-xs" style={{ color: "var(--accent-secondary)" }}>
          Edit on Plan →
        </Link>
      }
    >
      {values.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          No core values set. They live on the Growth Plan.
        </p>
      ) : (
        <ol className="space-y-2">
          {values.map((v, i) => (
            <li key={v.id} className="text-sm">
              <span className="font-bold mr-2" style={{ color: "var(--accent-secondary)" }}>
                {i + 1}.
              </span>
              <span className="font-bold">{v.name}</span>
              {v.description && (
                <span style={{ color: "var(--muted)" }}> — {v.description}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </Tile>
  );
}

/* ───── Private Notes ───── */

function PrivateNotesTile({ orgId, currentUserId, initial }: { orgId: string; currentUserId: string; initial: PrivateNote[] }) {
  const [notes, setNotes] = useState<PrivateNote[]>(initial);
  const [body, setBody] = useState("");
  const supabase = createClient();

  async function add() {
    const t = body.trim();
    if (!t) return;
    const { data, error } = await supabase
      .from("private_notes")
      .insert({ org_id: orgId, user_id: currentUserId, body: t })
      .select("id, body, pinned, updated_at")
      .single();
    if (!error && data) {
      setNotes([data as PrivateNote, ...notes]);
      setBody("");
    }
  }
  async function togglePin(n: PrivateNote) {
    const pinned = !n.pinned;
    setNotes(
      notes
        .map((x) => (x.id === n.id ? { ...x, pinned } : x))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at))
    );
    await supabase.from("private_notes").update({ pinned }).eq("id", n.id);
  }
  async function archive(id: string) {
    setNotes(notes.filter((x) => x.id !== id));
    await supabase
      .from("private_notes")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  return (
    <Tile title="Private Notes">
      <div className="flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Just for you..."
          className="flex-1 bg-transparent border rounded-md px-3 py-1.5 text-xs"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </div>
      {notes.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          Only you can see these.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {notes.slice(0, 8).map((n) => (
            <li key={n.id} className="flex items-start gap-2 text-sm">
              <button
                onClick={() => togglePin(n)}
                className="text-xs leading-tight"
                style={{ color: n.pinned ? "var(--warning)" : "var(--muted)" }}
                title={n.pinned ? "Unpin" : "Pin"}
              >
                {n.pinned ? "★" : "☆"}
              </button>
              <span className="flex-1">{n.body}</span>
              <button
                onClick={() => archive(n.id)}
                className="text-xs"
                style={{ color: "var(--muted)" }}
                title="Archive"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/* ───── Shared tab pill ───── */

function TileTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="px-2 py-1 rounded text-[11px] font-bold"
      style={{
        background: active ? "var(--accent-secondary)" : "transparent",
        color: active ? "var(--on-accent)" : "var(--muted)",
      }}
    >
      {children}
    </button>
  );
}
