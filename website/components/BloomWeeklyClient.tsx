"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";

type Metric = {
  id: string;
  name: string;
  unit: string | null;
  target_op: "gte" | "lte" | "eq" | "between";
  target_value: number | null;
  target_value_max: number | null;
  sort_order: number;
};
type Score = { id: string; metric_id: string; period_start: string; value: number | null };
type Rock = { id: string; title: string; status: "on_track" | "off_track" | "done"; is_company_rock: boolean; owner_user_id: string | null };
type Headline = { id: string; kind: "customer" | "employee"; body: string; shared_in_meeting_at: string | null; author_user_id: string | null };
type Todo = { id: string; title: string; due_at: string | null; completed_at: string | null; owner_user_id: string | null };
type OOItem = { id: string; title: string; phase: "discover" | "discuss" | "decide" | "solved" | "dropped"; priority: number; is_long_term: boolean; decision: string | null; solution_notes: string | null; owner_user_id: string | null };

export type MeetingData = {
  weeks: string[];
  quarter: string;
  thisWeek: string;
  metrics: Metric[];
  scores: Score[];
  rocks: Rock[];
  headlines: Headline[];
  todos: Todo[];
  ooItems: OOItem[];
};

type Step = {
  key: string;
  title: string;
  minutes: number;
};

// Agenda variants — same Bloom canon sections, different time budgets.
type AgendaVariant = "standard" | "compact" | "extended";

const AGENDA_VARIANTS: Record<AgendaVariant, Step[]> = {
  standard: [
    { key: "checkin", title: "Check-in", minutes: 5 },
    { key: "kpis", title: "KPIs", minutes: 5 },
    { key: "priorities", title: "Quarterly Priorities", minutes: 5 },
    { key: "headlines", title: "Headlines", minutes: 5 },
    { key: "todos", title: "To-Dos", minutes: 5 },
    { key: "oo", title: "O&O", minutes: 60 },
    { key: "wrapup", title: "Wrap-up", minutes: 5 },
  ],
  compact: [
    { key: "checkin", title: "Check-in", minutes: 3 },
    { key: "kpis", title: "KPIs", minutes: 3 },
    { key: "priorities", title: "Quarterly Priorities", minutes: 3 },
    { key: "headlines", title: "Headlines", minutes: 3 },
    { key: "todos", title: "To-Dos", minutes: 3 },
    { key: "oo", title: "O&O", minutes: 27 },
    { key: "wrapup", title: "Wrap-up", minutes: 3 },
  ],
  extended: [
    { key: "checkin", title: "Check-in", minutes: 10 },
    { key: "kpis", title: "KPIs", minutes: 10 },
    { key: "priorities", title: "Quarterly Priorities", minutes: 10 },
    { key: "headlines", title: "Headlines", minutes: 5 },
    { key: "todos", title: "To-Dos", minutes: 5 },
    { key: "oo", title: "O&O", minutes: 75 },
    { key: "wrapup", title: "Wrap-up", minutes: 5 },
  ],
};
const VARIANT_LABEL: Record<AgendaVariant, string> = {
  standard: "Standard (90)",
  compact: "Compact (45)",
  extended: "Extended (120)",
};

function fmtDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

export type RecentMeeting = {
  id: string;
  started_at: string;
  ended_at: string | null;
  stats: Record<string, number>;
};

export type ThreePs = { purpose: string; process: string; payoff: string };

type Props = {
  orgId: string;
  currentUserId: string;
  currentUserEmail: string;
  data: MeetingData;
  recent: RecentMeeting[];
  initialThreePs: ThreePs;
  members: OrgMember[];
  initialMeetingNotes: string;
};

export default function BloomWeeklyClient({
  orgId, currentUserId, currentUserEmail, data, recent, initialThreePs, members, initialMeetingNotes,
}: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [presence, setPresence] = useState<string[]>([]);
  const [history, setHistory] = useState<RecentMeeting[]>(recent);
  const [threePs, setThreePs] = useState<ThreePs>(initialThreePs);
  const [tangentOpen, setTangentOpen] = useState(false);
  const [tangentText, setTangentText] = useState("");
  const [variant, setVariant] = useState<AgendaVariant>("standard");
  const [attendeeIds, setAttendeeIds] = useState<string[]>([currentUserId].filter(Boolean));
  const [leaderId, setLeaderId] = useState<string | null>(currentUserId || null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [meetingNotes, setMeetingNotes] = useState(initialMeetingNotes);
  const notesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const agenda = AGENDA_VARIANTS[variant];
  const totalMin = agenda.reduce((s, a) => s + a.minutes, 0);

  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Realtime: shared agenda step + presence so all attendees stay in sync.
  useEffect(() => {
    const channel = supabase.channel(`bloom-weekly:${orgId}`, {
      config: { presence: { key: currentUserEmail } },
    });
    channelRef.current = channel;

    channel.on("broadcast", { event: "agenda" }, (msg) => {
      const p = msg.payload as {
        stepIdx: number;
        running: boolean;
        startedAt: number | null;
        variant?: AgendaVariant;
        attendeeIds?: string[];
        leaderId?: string | null;
      };
      setStepIdx(p.stepIdx);
      setRunning(p.running);
      setStartedAt(p.startedAt);
      if (p.variant) setVariant(p.variant);
      if (p.attendeeIds) setAttendeeIds(p.attendeeIds);
      if (p.leaderId !== undefined) setLeaderId(p.leaderId);
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      setPresence(Object.keys(state));
    });

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") channel.track({ at: Date.now() });
    });

    return () => {
      channel.unsubscribe();
      channelRef.current = null;
    };
  }, [orgId, currentUserEmail, supabase]);

  // Tick clock when running.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  function broadcast(next: {
    stepIdx: number;
    running: boolean;
    startedAt: number | null;
    variant?: AgendaVariant;
    attendeeIds?: string[];
    leaderId?: string | null;
  }) {
    setStepIdx(next.stepIdx);
    setRunning(next.running);
    setStartedAt(next.startedAt);
    if (next.variant) setVariant(next.variant);
    if (next.attendeeIds) setAttendeeIds(next.attendeeIds);
    if (next.leaderId !== undefined) setLeaderId(next.leaderId);
    channelRef.current?.send({
      type: "broadcast",
      event: "agenda",
      payload: {
        stepIdx: next.stepIdx,
        running: next.running,
        startedAt: next.startedAt,
        variant: next.variant ?? variant,
        attendeeIds: next.attendeeIds ?? attendeeIds,
        leaderId: next.leaderId !== undefined ? next.leaderId : leaderId,
      },
    });
  }

  function setVariantBroadcast(v: AgendaVariant) {
    broadcast({ stepIdx, running, startedAt, variant: v });
  }

  function toggleAttendee(userId: string) {
    const next = attendeeIds.includes(userId)
      ? attendeeIds.filter((id) => id !== userId)
      : [...attendeeIds, userId];
    broadcast({ stepIdx, running, startedAt, attendeeIds: next });
  }

  function setLeaderBroadcast(id: string | null) {
    broadcast({ stepIdx, running, startedAt, leaderId: id });
  }

  async function saveMeetingNotes(value: string) {
    setMeetingNotes(value);
    if (notesTimer.current) clearTimeout(notesTimer.current);
    notesTimer.current = setTimeout(async () => {
      await supabase
        .from("section_content")
        .upsert(
          { org_id: orgId, section_key: "bloom_weekly_scratch_notes", body: value },
          { onConflict: "org_id,section_key" }
        );
    }, 600);
  }

  async function saveThreePs(next: ThreePs) {
    setThreePs(next);
    const body = `Purpose: ${next.purpose}\nProcess: ${next.process}\nPayoff: ${next.payoff}`;
    await supabase
      .from("section_content")
      .upsert(
        { org_id: orgId, section_key: "bloom_weekly_three_ps", body },
        { onConflict: "org_id,section_key" }
      );
  }

  async function addTangent(text: string) {
    const t = text.trim();
    if (!t) return;
    await supabase
      .from("oo_items")
      .insert({ org_id: orgId, owner_user_id: currentUserId, title: t, is_long_term: false });
    setTangentText("");
    setTangentOpen(false);
  }

  function start() {
    broadcast({ stepIdx: 0, running: true, startedAt: Date.now() });
  }
  function pause() {
    broadcast({ stepIdx, running: false, startedAt });
  }
  function resume() {
    broadcast({ stepIdx, running: true, startedAt: startedAt ?? Date.now() });
  }
  function jump(idx: number) {
    broadcast({ stepIdx: idx, running, startedAt });
  }
  function next() {
    if (stepIdx < agenda.length - 1) broadcast({ stepIdx: stepIdx + 1, running, startedAt });
  }

  const elapsedMs = startedAt ? now - startedAt : 0;
  const elapsedMin = elapsedMs / 60000;

  // Per-step elapsed: cumulative minutes up to step start.
  const cumStart: number[] = agenda.reduce<number[]>((acc, a, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + agenda[i - 1].minutes);
    return acc;
  }, []);
  const stepElapsedMin = Math.max(0, elapsedMin - cumStart[stepIdx]);
  const stepMin = agenda[stepIdx].minutes;
  const stepFrac = Math.min(1, stepElapsedMin / stepMin);

  const overall = Math.min(1, elapsedMin / totalMin);
  const overrun = elapsedMin > totalMin;

  return (
    <div className="space-y-6 reveal max-w-6xl">
      <header className="space-y-2">
        <div className="section-label">Essential 3 — Meetings</div>
        <h1 className="text-4xl font-bold">Bloom Weekly</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          Live 90-minute leadership meeting. Week of {data.thisWeek}.
        </p>
        {history.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer" style={{ color: "var(--muted)" }}>
              Recent meetings ({history.length})
            </summary>
            <ul className="mt-2 space-y-1">
              {history.map((m) => (
                <li key={m.id} className="flex gap-3 text-xs" style={{ color: "var(--muted)" }}>
                  <span>{new Date(m.started_at).toLocaleString()}</span>
                  <span>·</span>
                  <span>{m.stats.oo_solved ?? 0} solved</span>
                  <span>·</span>
                  <span>{m.stats.priorities_off_track ?? 0} off-track priorities</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </header>

      <ThreePsBanner value={threePs} onSave={saveThreePs} />

      {/* Agenda timer */}
      <div
        className="rounded-md border p-4 space-y-3 sticky top-0 z-10"
        style={{ borderColor: "var(--border)", background: "var(--bg)" }}
      >
        <div className="flex items-center gap-3">
          <div className="text-3xl font-bold tabular-nums" style={{ color: overrun ? "var(--danger)" : "var(--accent)" }}>
            {fmtDuration(elapsedMs)}
          </div>
          <div className="text-sm" style={{ color: "var(--muted)" }}>
            of {totalMin}:00 total
          </div>
          <div className="flex-1" />
          <div className="text-xs" style={{ color: "var(--muted)" }}>
            {presence.length} in room: {presence.slice(0, 3).join(", ")}{presence.length > 3 ? "…" : ""}
          </div>
          <button
            onClick={() => setTangentOpen(!tangentOpen)}
            className="px-3 py-2 rounded-md text-xs font-bold border"
            style={{ borderColor: "var(--warning)", color: "var(--warning)", background: "transparent" }}
            title="Capture an off-topic item to the O&O list (faucet to funnel)"
          >
            + O&O
          </button>
          {!startedAt && (
            <button onClick={start} className="px-4 py-2 rounded-md text-sm font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
              Start meeting
            </button>
          )}
          {startedAt && running && (
            <button onClick={pause} className="px-4 py-2 rounded-md text-sm border" style={{ borderColor: "var(--border)", color: "var(--fg)" }}>
              Pause
            </button>
          )}
          {startedAt && !running && (
            <button onClick={resume} className="px-4 py-2 rounded-md text-sm font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
              Resume
            </button>
          )}
        </div>

        {/* Second toolbar row: variant, leader, notes */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2" style={{ color: "var(--muted)" }}>
            <span>Style</span>
            <select
              value={variant}
              onChange={(e) => setVariantBroadcast(e.target.value as AgendaVariant)}
              className="bg-transparent border rounded px-2 py-1 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            >
              {(Object.keys(AGENDA_VARIANTS) as AgendaVariant[]).map((v) => (
                <option key={v} value={v} className="bg-black">{VARIANT_LABEL[v]}</option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2" style={{ color: "var(--muted)" }}>
            <span>Leader</span>
            <select
              value={leaderId ?? ""}
              onChange={(e) => setLeaderBroadcast(e.target.value || null)}
              className="bg-transparent border rounded px-2 py-1 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            >
              <option value="" className="bg-black">— Unassigned —</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id} className="bg-black">
                  {memberLabel(m)}
                </option>
              ))}
            </select>
          </label>

          <div className="flex-1" />

          <button
            onClick={() => setNotesOpen(!notesOpen)}
            className="px-3 py-1.5 rounded-md text-xs font-bold border"
            style={{
              borderColor: "var(--accent-secondary)",
              color: notesOpen ? "var(--on-accent)" : "var(--accent-secondary)",
              background: notesOpen ? "var(--accent-secondary)" : "transparent",
            }}
            title="Open the meeting notes scratchpad"
          >
            Notes
          </button>
        </div>

        {/* Attendance row */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span style={{ color: "var(--muted)" }}>Attendance:</span>
          {members.length === 0 && (
            <span style={{ color: "var(--muted)" }}>No teammates yet.</span>
          )}
          {members.map((m) => {
            const present = attendeeIds.includes(m.user_id);
            const isLeader = leaderId === m.user_id;
            return (
              <button
                key={m.user_id}
                onClick={() => toggleAttendee(m.user_id)}
                className="px-2 py-1 rounded-md text-[11px] font-bold border"
                style={{
                  borderColor: present ? "var(--accent)" : "var(--border)",
                  background: present ? "var(--accent)" : "transparent",
                  color: present ? "var(--on-accent)" : "var(--muted)",
                }}
                title={present ? "Mark absent" : "Mark present"}
              >
                {isLeader && "★ "}
                {memberLabel(m)}
              </button>
            );
          })}
          <span className="ml-2" style={{ color: "var(--muted)" }}>
            {attendeeIds.length} present
          </span>
        </div>

        {tangentOpen && (
          <div className="flex gap-2">
            <input
              value={tangentText}
              onChange={(e) => setTangentText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTangent(tangentText)}
              placeholder="Add it to the O&O list..."
              className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
              style={{ borderColor: "var(--warning)", color: "var(--fg)" }}
              autoFocus
            />
            <button
              onClick={() => addTangent(tangentText)}
              className="px-3 py-2 rounded-md text-xs font-bold"
              style={{ background: "var(--warning)", color: "var(--on-accent)" }}
            >
              Capture
            </button>
            <button
              onClick={() => { setTangentOpen(false); setTangentText(""); }}
              className="px-3 py-2 rounded-md text-xs border"
              style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Overall progress bar */}
        <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--card)" }}>
          <div
            className="h-full transition-all"
            style={{ width: `${overall * 100}%`, background: overrun ? "var(--danger)" : "var(--accent)" }}
          />
        </div>

        {/* Step pills */}
        <div className="flex flex-wrap gap-2">
          {agenda.map((s, i) => {
            const active = i === stepIdx;
            const past = i < stepIdx;
            return (
              <button
                key={s.key}
                onClick={() => jump(i)}
                className="px-3 py-1.5 rounded-md text-xs font-bold border"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  background: active ? "var(--accent)" : "transparent",
                  color: active ? "var(--on-accent)" : past ? "var(--muted)" : "var(--fg)",
                  opacity: past ? 0.6 : 1,
                }}
              >
                {s.title} <span style={{ opacity: 0.7 }}>{s.minutes}m</span>
              </button>
            );
          })}
        </div>

        {/* Per-step bar */}
        <div className="flex items-center gap-3">
          <div className="text-xs" style={{ color: "var(--muted)" }}>
            {agenda[stepIdx].title}: {fmtDuration(Math.max(0, stepMin * 60000 - stepElapsedMin * 60000))} left
          </div>
          <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--card)" }}>
            <div
              className="h-full transition-all"
              style={{
                width: `${stepFrac * 100}%`,
                background: stepFrac >= 1 ? "var(--danger)" : "var(--accent-secondary)",
              }}
            />
          </div>
          <button onClick={next} className="text-xs px-3 py-1 rounded border" style={{ borderColor: "var(--border)", color: "var(--fg)" }}>
            Next →
          </button>
        </div>
      </div>

      {/* Step body */}
      <div className="min-h-[400px]">
        {agenda[stepIdx].key === "checkin" && <CheckInSection />}
        {agenda[stepIdx].key === "kpis" && <KPIsSection data={data} />}
        {agenda[stepIdx].key === "priorities" && <PrioritiesSection data={data} />}
        {agenda[stepIdx].key === "headlines" && <HeadlinesSection orgId={orgId} initial={data.headlines} />}
        {agenda[stepIdx].key === "todos" && <TodosSection orgId={orgId} initial={data.todos} />}
        {agenda[stepIdx].key === "oo" && <OOSection orgId={orgId} currentUserId={currentUserId} initial={data.ooItems} />}
        {agenda[stepIdx].key === "wrapup" && (
          <ConcludeSection
            orgId={orgId}
            currentUserId={currentUserId}
            data={data}
            startedAt={startedAt}
            attendeeIds={attendeeIds}
            leaderId={leaderId}
            scratchNotes={meetingNotes}
            onSaved={(m) => setHistory([m, ...history])}
          />
        )}
      </div>

      {/* Meeting Notes drawer */}
      {notesOpen && (
        <div
          className="fixed top-0 right-0 h-full w-full md:w-[420px] z-30 border-l flex flex-col"
          style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        >
          <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--border)" }}>
            <div>
              <div className="section-label">Meeting notes</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                Persistent scratchpad. Snapshots to the meeting record on save.
              </div>
            </div>
            <button
              onClick={() => setNotesOpen(false)}
              className="w-8 h-8 rounded border text-xs"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              aria-label="Close notes"
            >
              ✕
            </button>
          </div>
          <textarea
            value={meetingNotes}
            onChange={(e) => saveMeetingNotes(e.target.value)}
            placeholder="Decisions, parking-lot, links, anything worth keeping…"
            className="flex-1 p-4 bg-transparent border-0 resize-none text-sm leading-relaxed focus:outline-none"
            style={{ color: "var(--fg)" }}
          />
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────  step bodies  ────────────────────────── */

function CheckInSection() {
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Check-in</h2>
      <p style={{ color: "var(--muted)" }}>
        Each person shares: one personal best and one professional best from the week.
      </p>
      <ul className="text-sm space-y-1" style={{ color: "var(--muted)" }}>
        <li>· Keep it brief, under one minute each.</li>
        <li>· Authentic connection over robotic pleasantries.</li>
      </ul>
    </div>
  );
}

function KPIsSection({ data }: { data: MeetingData }) {
  const scoreMap = new Map<string, number | null>();
  for (const s of data.scores) scoreMap.set(`${s.metric_id}|${s.period_start}`, s.value);
  const onTarget = (m: Metric, v: number | null | undefined) => {
    if (v == null || m.target_value == null) return null;
    switch (m.target_op) {
      case "gte": return v >= m.target_value;
      case "lte": return v <= m.target_value;
      case "eq":  return v === m.target_value;
      case "between":
        return m.target_value_max != null && v >= m.target_value && v <= m.target_value_max;
    }
  };
  const shortWeek = (iso: string) => {
    const d = new Date(iso + "T00:00:00Z");
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  };
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">KPIs · Scorecard</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Anything off track? Add it to O&O. No discussion here.
      </p>
      <div className="overflow-x-auto rounded-md border" style={{ borderColor: "var(--border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: "var(--card)" }}>
              <th className="p-2 text-left font-bold">Metric</th>
              <th className="p-2 text-left font-bold">Target</th>
              {data.weeks.map((w) => (
                <th key={w} className="p-2 text-center font-bold" style={{ color: "var(--muted)" }}>
                  {shortWeek(w)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.metrics.map((m) => (
              <tr key={m.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                <td className="p-2 font-bold">{m.name}{m.unit && <span style={{ color: "var(--muted)" }}> ({m.unit})</span>}</td>
                <td className="p-2 text-xs" style={{ color: "var(--muted)" }}>
                  {m.target_value != null ? `${m.target_op === "gte" ? "≥" : m.target_op === "lte" ? "≤" : m.target_op === "eq" ? "=" : "↔"} ${m.target_value}` : "—"}
                </td>
                {data.weeks.map((w) => {
                  const v = scoreMap.get(`${m.id}|${w}`);
                  const ok = onTarget(m, v);
                  return (
                    <td key={w} className="p-2 text-center tabular-nums"
                        style={{ color: ok === false ? "var(--danger)" : ok === true ? "var(--accent)" : "var(--muted)" }}>
                      {v ?? "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
            {data.metrics.length === 0 && (
              <tr><td colSpan={data.weeks.length + 2} className="p-6 text-center" style={{ color: "var(--muted)" }}>No metrics. Add some on the Scorecard page.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PrioritiesSection({ data }: { data: MeetingData }) {
  const company = data.rocks.filter((r) => r.is_company_rock);
  const individual = data.rocks.filter((r) => !r.is_company_rock);
  const dot = (s: Rock["status"]) =>
    s === "done" ? "var(--accent)" : s === "on_track" ? "var(--success)" : "var(--warning)";
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Quarterly Priorities · {data.quarter}</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Each owner: on track or off track? Off-track items go to O&O.
      </p>
      {company.length > 0 && (
        <section className="space-y-2">
          <div className="section-label">Company</div>
          {company.map((r) => (
            <div key={r.id} className="flex items-center gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: dot(r.status) }} />
              <span className="flex-1 text-sm">{r.title}</span>
              <span className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>{r.status.replace("_", " ")}</span>
            </div>
          ))}
        </section>
      )}
      <section className="space-y-2">
        <div className="section-label">Individual</div>
        {individual.length === 0 && <div className="text-sm" style={{ color: "var(--muted)" }}>None this quarter.</div>}
        {individual.map((r) => (
          <div key={r.id} className="flex items-center gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: dot(r.status) }} />
            <span className="flex-1 text-sm">{r.title}</span>
            <span className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>{r.status.replace("_", " ")}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function HeadlinesSection({ orgId, initial }: { orgId: string; initial: Headline[] }) {
  const [items, setItems] = useState(initial);
  const supabase = createClient();

  async function markShared(id: string) {
    const prev = items;
    setItems(items.filter((i) => i.id !== id));
    const { error } = await supabase
      .from("headlines")
      .update({ shared_in_meeting_at: new Date().toISOString() })
      .eq("id", id);
    if (error) setItems(prev);
  }
  const customer = items.filter((h) => h.kind === "customer");
  const employee = items.filter((h) => h.kind === "employee");

  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Headlines</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Customer and employee good news. Mark each as shared after reading aloud.
      </p>
      {items.length === 0 && <div className="text-sm" style={{ color: "var(--muted)" }}>No new headlines this week.</div>}
      {[
        ["Customer", customer, "var(--success)"],
        ["Employee", employee, "var(--accent-secondary)"],
      ].map(([label, list, bg]) => (list as Headline[]).length > 0 && (
        <section key={label as string} className="space-y-2">
          <div className="section-label">{label as string}</div>
          {(list as Headline[]).map((h) => (
            <div key={h.id} className="flex items-start gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
              <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded shrink-0"
                    style={{ background: bg as string, color: "var(--on-accent)" }}>
                {h.kind}
              </span>
              <span className="flex-1 text-sm">{h.body}</span>
              <button onClick={() => markShared(h.id)} className="text-xs px-2 py-1 rounded border" style={{ borderColor: "var(--border)", color: "var(--fg)" }}>
                Shared ✓
              </button>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function TodosSection({ orgId, initial }: { orgId: string; initial: Todo[] }) {
  const [items, setItems] = useState(initial);
  const supabase = createClient();
  async function toggle(t: Todo) {
    const completed_at = t.completed_at ? null : new Date().toISOString();
    const prev = items;
    setItems(items.map((i) => (i.id === t.id ? { ...i, completed_at } : i)));
    const { error } = await supabase.from("todos").update({ completed_at }).eq("id", t.id);
    if (error) setItems(prev);
  }
  const open = items.filter((t) => !t.completed_at);
  const done = items.filter((t) => t.completed_at);
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">To-Do List</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Last week's commitments. Goal: 90%+ done.
      </p>
      <div className="text-xs" style={{ color: "var(--muted)" }}>
        Done {done.length} of {items.length} ({items.length === 0 ? 0 : Math.round((done.length / items.length) * 100)}%)
      </div>
      {open.map((t) => (
        <div key={t.id} className="flex items-center gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
          <input type="checkbox" checked={false} onChange={() => toggle(t)} className="h-4 w-4" />
          <span className="flex-1 text-sm">{t.title}</span>
          {t.due_at && <span className="text-xs" style={{ color: "var(--muted)" }}>{t.due_at}</span>}
        </div>
      ))}
      {done.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer" style={{ color: "var(--muted)" }}>Done ({done.length})</summary>
          <div className="mt-2 space-y-1">
            {done.map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-2 rounded" style={{ color: "var(--muted)" }}>
                <input type="checkbox" checked readOnly className="h-4 w-4" />
                <span className="flex-1 text-sm line-through">{t.title}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

const OO_ACTIVE: OOItem["phase"][] = ["discover", "discuss", "decide"];

function OOSection({ orgId, currentUserId, initial }: { orgId: string; currentUserId: string; initial: OOItem[] }) {
  const [items, setItems] = useState(initial);
  const [title, setTitle] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [decisionDraft, setDecisionDraft] = useState("");
  const supabase = createClient();

  async function add() {
    const t = title.trim();
    if (!t) return;
    const { data, error } = await supabase
      .from("oo_items")
      .insert({ org_id: orgId, owner_user_id: currentUserId, title: t, is_long_term: false })
      .select("id, title, phase, priority, is_long_term, decision, solution_notes, owner_user_id")
      .single();
    if (!error && data) {
      setItems([data as OOItem, ...items]);
      setTitle("");
    }
  }
  async function bump(i: OOItem, delta: number) {
    const priority = i.priority + delta;
    setItems(items.map((x) => (x.id === i.id ? { ...x, priority } : x)));
    await supabase.from("oo_items").update({ priority }).eq("id", i.id);
  }
  async function advancePhase(i: OOItem, phase: OOItem["phase"]) {
    setItems(items.map((x) => (x.id === i.id ? { ...x, phase } : x)));
    await supabase.from("oo_items").update({ phase }).eq("id", i.id);
  }
  async function solve(i: OOItem, decision: string) {
    setItems(items.map((x) => (x.id === i.id ? { ...x, phase: "solved", decision } : x)));
    await supabase.from("oo_items").update({ phase: "solved", solved_at: new Date().toISOString(), decision }).eq("id", i.id);
    setActiveId(null);
    setDecisionDraft("");
  }
  async function drop(i: OOItem) {
    setItems(items.map((x) => (x.id === i.id ? { ...x, phase: "dropped" } : x)));
    await supabase.from("oo_items").update({ phase: "dropped", solved_at: new Date().toISOString() }).eq("id", i.id);
  }

  const open = items.filter((i) => OO_ACTIVE.includes(i.phase)).sort((a, b) => b.priority - a.priority);
  const top = open[0];

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">O&O · Discover, Discuss, Decide</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Bulk of the meeting. Highest priority first. Cap at 1–3 items.
      </p>

      <div className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Add to O&O..."
          className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
        <button onClick={add} className="px-4 py-2 rounded-md text-sm font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
          Add
        </button>
      </div>

      {top && (
        <div className="rounded-md border-2 p-4 space-y-3" style={{ borderColor: "var(--accent)", background: "var(--card)" }}>
          <div className="flex items-center justify-between">
            <div className="section-label" style={{ color: "var(--accent)" }}>Now in {top.phase}</div>
            <div className="flex gap-1">
              {(["discover", "discuss", "decide"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => advancePhase(top, p)}
                  className="text-[10px] uppercase tracking-wider px-2 py-1 rounded border font-bold"
                  style={{
                    borderColor: top.phase === p ? "var(--accent)" : "var(--border)",
                    background: top.phase === p ? "var(--accent)" : "transparent",
                    color: top.phase === p ? "var(--on-accent)" : "var(--muted)",
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="text-xl font-bold">{top.title}</div>
          {activeId === top.id ? (
            <div className="flex gap-2">
              <input
                value={decisionDraft}
                onChange={(e) => setDecisionDraft(e.target.value)}
                placeholder="Decision / next action..."
                className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                autoFocus
              />
              <button onClick={() => solve(top, decisionDraft)} className="px-4 py-2 rounded-md text-sm font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
                Solved
              </button>
              <button onClick={() => { setActiveId(null); setDecisionDraft(""); }} className="px-4 py-2 rounded-md text-sm border" style={{ borderColor: "var(--border)", color: "var(--fg)" }}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => setActiveId(top.id)} className="px-4 py-2 rounded-md text-sm font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
                Mark solved
              </button>
              <button onClick={() => drop(top)} className="px-4 py-2 rounded-md text-sm border" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
                Drop
              </button>
            </div>
          )}
        </div>
      )}

      <section className="space-y-2">
        <div className="section-label">Queue ({open.length})</div>
        {open.length === 0 && <div className="text-sm" style={{ color: "var(--muted)" }}>No open items.</div>}
        {open.slice(top ? 1 : 0).map((i) => (
          <div key={i.id} className="flex items-center gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
            <div className="flex flex-col">
              <button onClick={() => bump(i, 1)} className="text-xs leading-none" style={{ color: "var(--muted)" }}>▲</button>
              <span className="text-xs text-center" style={{ color: "var(--muted)" }}>{i.priority}</span>
              <button onClick={() => bump(i, -1)} className="text-xs leading-none" style={{ color: "var(--muted)" }}>▼</button>
            </div>
            <span className="flex-1 text-sm">{i.title}</span>
            <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>{i.phase}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function ConcludeSection({
  orgId, currentUserId, data, startedAt, attendeeIds, leaderId, scratchNotes, onSaved,
}: {
  orgId: string;
  currentUserId: string;
  data: MeetingData;
  startedAt: number | null;
  attendeeIds: string[];
  leaderId: string | null;
  scratchNotes: string;
  onSaved: (m: RecentMeeting) => void;
}) {
  const offTrack = data.rocks.filter((r) => r.status === "off_track").length;
  const newTodos = data.todos.filter((t) => !t.completed_at).length;
  const solved = data.ooItems.filter((i) => i.phase === "solved").length;

  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function saveMeeting() {
    setBusy(true);
    const stats: Record<string, number | string | null> = {
      oo_solved: solved,
      priorities_off_track: offTrack,
      todos_open: newTodos,
      headlines_shared: data.headlines.filter((h) => h.shared_in_meeting_at).length,
      leader_user_id: leaderId,
    };
    // Combine wrap-up notes and the running scratchpad into the meeting record.
    const combinedNotes = [notes.trim(), scratchNotes.trim()]
      .filter(Boolean)
      .join("\n\n---\n\n") || null;
    const startedIso = startedAt ? new Date(startedAt).toISOString() : new Date().toISOString();
    const { data: meeting, error } = await supabase
      .from("meetings")
      .insert({
        org_id: orgId,
        kind: "bloom_weekly",
        started_at: startedIso,
        ended_at: new Date().toISOString(),
        stats,
        attendee_user_ids: attendeeIds,
        notes: combinedNotes,
      })
      .select("id, started_at, ended_at, stats")
      .single();

    if (error || !meeting) {
      setBusy(false);
      return;
    }

    if (rating !== null && currentUserId) {
      await supabase.from("meeting_ratings").insert({
        org_id: orgId,
        meeting_id: meeting.id,
        user_id: currentUserId,
        rating,
        comment: comment || null,
      });
    }

    onSaved(meeting as RecentMeeting);
    setSaved(true);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Wrap-up</h2>
      <ul className="space-y-2 text-sm">
        <li>· Recap new to-dos: <span className="font-bold">{newTodos}</span> open</li>
        <li>· Cascading messages, what does the team need to know?</li>
        <li>· Rate the meeting (1–10), each person shares.</li>
      </ul>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="O&O solved" value={solved} />
        <Stat label="Priorities off-track" value={offTrack} accent={offTrack > 0} />
        <Stat label="Open to-dos" value={newTodos} />
      </div>

      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="section-label">Your rating</div>
        <div className="flex gap-1">
          {[1,2,3,4,5,6,7,8,9,10].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              disabled={saved}
              className="w-9 h-9 rounded-md text-sm font-bold border"
              style={{
                borderColor: rating === n ? "var(--accent)" : "var(--border)",
                background: rating === n ? "var(--accent)" : "transparent",
                color: rating === n ? "var(--on-accent)" : "var(--fg)",
              }}
            >
              {n}
            </button>
          ))}
        </div>
        <input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={saved}
          placeholder="Optional comment..."
          className="w-full bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </div>

      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="section-label">Cascading messages / facilitator notes</div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={saved}
          placeholder="What does the rest of the team need to know?"
          className="w-full min-h-[80px] bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={saveMeeting}
          disabled={busy || saved}
          className="px-5 py-2.5 rounded-md text-sm font-bold disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          {saved ? "Meeting saved ✓" : busy ? "Saving..." : "Save & end meeting"}
        </button>
        <span className="text-xs" style={{ color: "var(--muted)" }}>
          {attendeeIds.length} attendees recorded
        </span>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-md border p-4" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
      <div className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>{label}</div>
      <div className="text-3xl font-bold" style={{ color: accent ? "var(--warning)" : "var(--fg)" }}>{value}</div>
    </div>
  );
}

function ThreePsBanner({ value, onSave }: { value: ThreePs; onSave: (v: ThreePs) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const empty = !value.purpose && !value.process && !value.payoff;

  const fields: Array<[keyof ThreePs, string, string]> = [
    ["purpose", "Purpose", "Why are we here?"],
    ["process", "Process", "How will we tackle this?"],
    ["payoff", "Payoff", "What's in it for everyone?"],
  ];

  if (editing) {
    return (
      <div
        className="rounded-md border p-4 space-y-3"
        style={{ borderColor: "var(--accent-secondary)", background: "var(--card)" }}
      >
        <div className="section-label">Three P's</div>
        {fields.map(([k, label, placeholder]) => (
          <div key={k} className="flex gap-3 items-start">
            <div className="text-xs font-bold w-20 pt-2" style={{ color: "var(--accent-secondary)" }}>
              {label}
            </div>
            <input
              value={draft[k]}
              onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              placeholder={placeholder}
              className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
          </div>
        ))}
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => { setDraft(value); setEditing(false); }}
            className="px-3 py-1.5 rounded text-xs border"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
          >
            Cancel
          </button>
          <button
            onClick={() => { onSave(draft); setEditing(false); }}
            className="px-3 py-1.5 rounded text-xs font-bold"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Save
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-md border p-4 space-y-2"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex items-center justify-between">
        <div className="section-label">Three P's</div>
        <button
          onClick={() => setEditing(true)}
          className="text-xs"
          style={{ color: "var(--muted)" }}
        >
          {empty ? "Set" : "Edit"}
        </button>
      </div>
      {empty ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Declare the meeting's Purpose, Process, and Payoff before starting.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-4 text-sm">
          {fields.map(([k, label]) => (
            <div key={k}>
              <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
                {label}
              </div>
              <div className="mt-1" style={{ color: value[k] ? "var(--fg)" : "var(--muted)" }}>
                {value[k] || "—"}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
