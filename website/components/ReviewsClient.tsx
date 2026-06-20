"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";
import OwnerPicker from "@/components/OwnerPicker";
import { currentQuarter } from "@/lib/dates";

export type Cycle = {
  id: string;
  name: string;
  quarter_start: string;
  due_date: string;
  self_eval_enabled: boolean;
  manager_questionnaire_enabled: boolean;
  email_notify: boolean;
  status: "open" | "closed";
  created_by: string | null;
  created_at: string;
};

export type Session = {
  id: string;
  cycle_id: string;
  reviewer_user_id: string | null;
  reviewee_user_id: string;
  status: "pending" | "in_progress" | "completed";
  self_eval_notes: string | null;
  manager_notes: string | null;
  shared_notes: string | null;
  completed_at: string | null;
};

type Props = {
  orgId: string;
  currentUserId: string;
  members: OrgMember[];
  initialCycles: Cycle[];
  initialSessions: Session[];
};

const STATUS_LABEL: Record<Session["status"], string> = {
  pending: "Not started",
  in_progress: "In progress",
  completed: "Completed",
};
const STATUS_COLOR: Record<Session["status"], string> = {
  pending: "var(--muted)",
  in_progress: "var(--warning)",
  completed: "var(--success)",
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}
function plusDaysIso(days: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function ReviewsClient({ orgId, currentUserId, members, initialCycles, initialSessions }: Props) {
  const [cycles, setCycles] = useState<Cycle[]>(initialCycles);
  const [sessions, setSessions] = useState<Session[]>(initialSessions);
  const [showNew, setShowNew] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(cycles[0]?.id ?? null);
  const supabase = createClient();

  const sessionsByCycle = useMemo(() => {
    const m = new Map<string, Session[]>();
    for (const s of sessions) {
      if (!m.has(s.cycle_id)) m.set(s.cycle_id, []);
      m.get(s.cycle_id)!.push(s);
    }
    return m;
  }, [sessions]);

  async function createCycle(input: {
    name: string;
    quarter_start: string;
    due_date: string;
    self_eval_enabled: boolean;
    manager_questionnaire_enabled: boolean;
    email_notify: boolean;
  }) {
    const { data: cycle, error } = await supabase
      .from("one_on_one_cycles")
      .insert({
        org_id: orgId,
        created_by: currentUserId,
        ...input,
      })
      .select("id, name, quarter_start, due_date, self_eval_enabled, manager_questionnaire_enabled, email_notify, status, created_by, created_at")
      .single();

    if (error || !cycle) return;

    // Auto-create one session per member (except the cycle creator).
    const targets = members.filter((m) => m.user_id !== currentUserId);
    if (targets.length > 0) {
      const rows = targets.map((m) => ({
        org_id: orgId,
        cycle_id: cycle.id,
        reviewer_user_id: currentUserId,
        reviewee_user_id: m.user_id,
      }));
      const { data: createdSessions } = await supabase
        .from("one_on_one_sessions")
        .insert(rows)
        .select("id, cycle_id, reviewer_user_id, reviewee_user_id, status, self_eval_notes, manager_notes, shared_notes, completed_at");
      if (createdSessions) setSessions([...sessions, ...(createdSessions as Session[])]);
    }

    setCycles([cycle as Cycle, ...cycles]);
    setExpanded(cycle.id);
    setShowNew(false);
  }

  async function updateSession(s: Session, patch: Partial<Session>) {
    setSessions(sessions.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    await supabase.from("one_on_one_sessions").update(patch).eq("id", s.id);
  }

  async function setCycleStatus(c: Cycle, status: Cycle["status"]) {
    setCycles(cycles.map((x) => (x.id === c.id ? { ...x, status } : x)));
    await supabase.from("one_on_one_cycles").update({ status }).eq("id", c.id);
  }

  async function archiveCycle(id: string) {
    setCycles(cycles.filter((c) => c.id !== id));
    setSessions(sessions.filter((s) => s.cycle_id !== id));
    await supabase
      .from("one_on_one_cycles")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  return (
    <div className="space-y-4">
      {showNew ? (
        <NewCycleForm
          onCancel={() => setShowNew(false)}
          onCreate={createCycle}
        />
      ) : (
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-2 rounded-md text-sm font-bold"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          + New cycle
        </button>
      )}

      {cycles.length === 0 && !showNew && (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          No cycles yet. Create one to kick off your team&apos;s quarterly check-ins.
        </p>
      )}

      <div className="space-y-3">
        {cycles.map((c) => {
          const cs = sessionsByCycle.get(c.id) ?? [];
          const done = cs.filter((s) => s.status === "completed").length;
          const isOpen = expanded === c.id;
          return (
            <section
              key={c.id}
              className="rounded-lg border"
              style={{ borderColor: "var(--border)", background: "var(--card)" }}
            >
              <button
                onClick={() => setExpanded(isOpen ? null : c.id)}
                className="w-full text-left p-4 flex flex-wrap items-center gap-3"
              >
                <span className="text-xs leading-none" style={{ color: "var(--muted)" }}>
                  {isOpen ? "▼" : "▶"}
                </span>
                <div className="flex-1">
                  <div className="font-bold">{c.name}</div>
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    Quarter start {c.quarter_start} · Due {c.due_date}
                  </div>
                </div>
                <span
                  className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded"
                  style={{
                    background: c.status === "open" ? "var(--accent-secondary)" : "var(--border)",
                    color: c.status === "open" ? "var(--on-accent)" : "var(--muted)",
                  }}
                >
                  {c.status}
                </span>
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  {done} / {cs.length} done
                </span>
              </button>

              {isOpen && (
                <div className="border-t p-4 space-y-3" style={{ borderColor: "var(--border)" }}>
                  <div className="flex flex-wrap gap-2 text-xs" style={{ color: "var(--muted)" }}>
                    {c.self_eval_enabled && <span>Self-eval on</span>}
                    {c.manager_questionnaire_enabled && <span>· Manager questionnaire on</span>}
                    {c.email_notify && <span>· Email notify on</span>}
                  </div>

                  {cs.length === 0 ? (
                    <p className="text-xs" style={{ color: "var(--muted)" }}>
                      No sessions in this cycle.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {cs.map((s) => (
                        <SessionRow
                          key={s.id}
                          session={s}
                          members={members}
                          onUpdate={updateSession}
                        />
                      ))}
                    </ul>
                  )}

                  <div className="flex gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                    <button
                      onClick={() => setCycleStatus(c, c.status === "open" ? "closed" : "open")}
                      className="text-xs px-3 py-1 rounded border"
                      style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                    >
                      {c.status === "open" ? "Close cycle" : "Reopen cycle"}
                    </button>
                    <button
                      onClick={() => archiveCycle(c.id)}
                      className="text-xs px-3 py-1 rounded border"
                      style={{ borderColor: "var(--border)", color: "var(--danger)" }}
                    >
                      Archive
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function NewCycleForm({
  onCancel, onCreate,
}: {
  onCancel: () => void;
  onCreate: (input: {
    name: string;
    quarter_start: string;
    due_date: string;
    self_eval_enabled: boolean;
    manager_questionnaire_enabled: boolean;
    email_notify: boolean;
  }) => Promise<void>;
}) {
  const [name, setName] = useState(`Quarterly 1:1 — ${currentQuarter()}`);
  const [quarterStart, setQuarterStart] = useState(todayIso());
  const [dueDate, setDueDate] = useState(plusDaysIso(14));
  const [selfEval, setSelfEval] = useState(true);
  const [managerQ, setManagerQ] = useState(true);
  const [emailNotify, setEmailNotify] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    setBusy(true);
    await onCreate({
      name: name.trim(),
      quarter_start: quarterStart,
      due_date: dueDate,
      self_eval_enabled: selfEval,
      manager_questionnaire_enabled: managerQ,
      email_notify: emailNotify,
    });
    setBusy(false);
  }

  return (
    <section
      className="rounded-lg border p-5 space-y-4"
      style={{ borderColor: "var(--accent)", background: "var(--card)" }}
    >
      <h2 className="text-lg font-bold">New cycle</h2>

      <FieldRow label="Name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </FieldRow>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <FieldRow label="Quarter start">
          <input
            type="date"
            value={quarterStart}
            onChange={(e) => setQuarterStart(e.target.value)}
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
        </FieldRow>
        <FieldRow label="Due date">
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
        </FieldRow>
      </div>

      <div className="space-y-2">
        <Toggle label="Self-evaluation enabled" value={selfEval} onChange={setSelfEval} />
        <Toggle label="Manager questionnaire enabled" value={managerQ} onChange={setManagerQ} />
        <Toggle label="Email participants when created" value={emailNotify} onChange={setEmailNotify} />
      </div>

      <div className="flex gap-2 pt-2">
        <button
          onClick={submit}
          disabled={busy || !name.trim()}
          className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          {busy ? "Creating…" : "Create cycle"}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 rounded-md text-sm border"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          Cancel
        </button>
      </div>
    </section>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
        {label}
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
      <span>{label}</span>
    </label>
  );
}

function SessionRow({
  session, members, onUpdate,
}: {
  session: Session;
  members: OrgMember[];
  onUpdate: (s: Session, patch: Partial<Session>) => void;
}) {
  const reviewee = members.find((m) => m.user_id === session.reviewee_user_id);
  const [expanded, setExpanded] = useState(false);
  const [shared, setShared] = useState(session.shared_notes ?? "");

  function markComplete() {
    onUpdate(session, { status: "completed", completed_at: new Date().toISOString(), shared_notes: shared });
  }
  function reopen() {
    onUpdate(session, { status: "in_progress", completed_at: null });
  }

  return (
    <li className="rounded-md border" style={{ borderColor: "var(--border)" }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left p-3 flex items-center gap-3"
      >
        <span className="text-xs leading-none" style={{ color: "var(--muted)" }}>
          {expanded ? "▼" : "▶"}
        </span>
        <span className="flex-1 text-sm font-bold">
          {reviewee ? memberLabel(reviewee) : "Unknown reviewee"}
        </span>
        <OwnerPicker
          members={members}
          value={session.reviewer_user_id}
          onChange={(uid) => onUpdate(session, { reviewer_user_id: uid })}
          allowUnassigned
        />
        <span
          className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded"
          style={{ background: STATUS_COLOR[session.status], color: "var(--on-accent)" }}
        >
          {STATUS_LABEL[session.status]}
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 space-y-3 border-t" style={{ borderColor: "var(--border)" }}>
          <FieldRow label="Self-evaluation notes (filled by reviewee)">
            <textarea
              value={session.self_eval_notes ?? ""}
              onChange={(e) => onUpdate(session, { self_eval_notes: e.target.value })}
              placeholder="What went well? What's hard? Where do you want to grow?"
              rows={3}
              className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
          </FieldRow>

          <FieldRow label="Manager notes (private to reviewer)">
            <textarea
              value={session.manager_notes ?? ""}
              onChange={(e) => onUpdate(session, { manager_notes: e.target.value })}
              placeholder="Prep, observations, things to bring up…"
              rows={3}
              className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
          </FieldRow>

          <FieldRow label="Shared outcomes (filled together after the conversation)">
            <textarea
              value={shared}
              onChange={(e) => setShared(e.target.value)}
              onBlur={() => onUpdate(session, { shared_notes: shared })}
              placeholder="Agreements, commitments, next steps."
              rows={3}
              className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
          </FieldRow>

          <div className="flex gap-2">
            {session.status === "completed" ? (
              <button
                onClick={reopen}
                className="text-xs px-3 py-1.5 rounded border"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              >
                Reopen
              </button>
            ) : (
              <>
                {session.status === "pending" && (
                  <button
                    onClick={() => onUpdate(session, { status: "in_progress" })}
                    className="text-xs px-3 py-1.5 rounded border"
                    style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                  >
                    Start
                  </button>
                )}
                <button
                  onClick={markComplete}
                  className="text-xs px-3 py-1.5 rounded font-bold"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                >
                  Mark complete
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
