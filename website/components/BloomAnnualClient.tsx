"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";
import { type Cadence, formatPeriod } from "@/lib/dates";

type Rock = {
  id: string;
  title: string;
  status: "on_track" | "off_track" | "done";
  is_company_rock: boolean;
  owner_user_id: string | null;
  quarter: string;
};

type OOItem = {
  id: string;
  title: string;
  phase: "discover" | "discuss" | "decide" | "solved" | "dropped";
  priority: number;
  is_long_term: boolean;
  decision: string | null;
  owner_user_id: string | null;
};

type Metric = {
  id: string;
  name: string;
  unit: string | null;
  target_op: "gte" | "lte" | "eq" | "between";
  target_value: number | null;
  target_value_max: number | null;
  owner_user_id: string | null;
  cadence: Cadence;
};

type Score = { id: string; metric_id: string; period_start: string; value: number | null };
type CoreValue = { id: string; name: string; description: string | null; sort_order: number };

export type AnnualData = {
  year: string;
  nextQuarter: string;
  quarterlyAnchors: string[];
  yearRocks: Rock[];
  nextRocks: Rock[];
  longTermOO: OOItem[];
  kpiMetrics: Metric[];
  kpiScores: Score[];
  coreValues: CoreValue[];
  planSnapshot: Record<string, string>;
};

export type RecentMeeting = {
  id: string;
  started_at: string;
  ended_at: string | null;
  stats: Record<string, number | string | null>;
};

export type ThreePs = { purpose: string; process: string; payoff: string };

type Step = { key: string; title: string; minutes: number };

const AGENDA: Step[] = [
  { key: "checkin", title: "Annual Check-in", minutes: 45 },
  { key: "vision", title: "Vision Review", minutes: 90 },
  { key: "kpis", title: "KPI Annual Review", minutes: 45 },
  { key: "year_rocks", title: "Year in Rocks", minutes: 45 },
  { key: "oo", title: "Long-Term O&O", minutes: 240 },
  { key: "three_year", title: "3-Year Future Refresh", minutes: 60 },
  { key: "one_year", title: "1-Year Plan Refresh", minutes: 60 },
  { key: "next_rocks", title: "Q1 Rocks", minutes: 90 },
  { key: "cascade", title: "Cascade & Next Steps", minutes: 30 },
  { key: "wrapup", title: "Wrap-up", minutes: 15 },
];
const TOTAL_MIN = AGENDA.reduce((s, a) => s + a.minutes, 0);

function fmtDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

type Props = {
  orgId: string;
  currentUserId: string;
  currentUserEmail: string;
  members: OrgMember[];
  data: AnnualData;
  recent: RecentMeeting[];
  initialThreePs: ThreePs;
  initialMeetingNotes: string;
};

export default function BloomAnnualClient({
  orgId, currentUserId, currentUserEmail, members, data, recent, initialThreePs, initialMeetingNotes,
}: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [presence, setPresence] = useState<string[]>([]);
  const [history, setHistory] = useState<RecentMeeting[]>(recent);
  const [threePs, setThreePs] = useState<ThreePs>(initialThreePs);
  const [attendeeIds, setAttendeeIds] = useState<string[]>([currentUserId].filter(Boolean));
  const [leaderId, setLeaderId] = useState<string | null>(currentUserId || null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [meetingNotes, setMeetingNotes] = useState(initialMeetingNotes);
  const notesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [yearRocks, setYearRocks] = useState<Rock[]>(data.yearRocks);
  const [nextRocks, setNextRocks] = useState<Rock[]>(data.nextRocks);

  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    const channel = supabase.channel(`bloom-annual:${orgId}`, {
      config: { presence: { key: currentUserEmail } },
    });
    channelRef.current = channel;

    channel.on("broadcast", { event: "agenda" }, (msg) => {
      const p = msg.payload as {
        stepIdx: number;
        running: boolean;
        startedAt: number | null;
        attendeeIds?: string[];
        leaderId?: string | null;
      };
      setStepIdx(p.stepIdx);
      setRunning(p.running);
      setStartedAt(p.startedAt);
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

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  function broadcast(next: {
    stepIdx: number;
    running: boolean;
    startedAt: number | null;
    attendeeIds?: string[];
    leaderId?: string | null;
  }) {
    setStepIdx(next.stepIdx);
    setRunning(next.running);
    setStartedAt(next.startedAt);
    if (next.attendeeIds) setAttendeeIds(next.attendeeIds);
    if (next.leaderId !== undefined) setLeaderId(next.leaderId);
    channelRef.current?.send({
      type: "broadcast",
      event: "agenda",
      payload: {
        stepIdx: next.stepIdx,
        running: next.running,
        startedAt: next.startedAt,
        attendeeIds: next.attendeeIds ?? attendeeIds,
        leaderId: next.leaderId !== undefined ? next.leaderId : leaderId,
      },
    });
  }

  function start() { broadcast({ stepIdx: 0, running: true, startedAt: Date.now() }); }
  function pause() { broadcast({ stepIdx, running: false, startedAt }); }
  function resume() { broadcast({ stepIdx, running: true, startedAt: startedAt ?? Date.now() }); }
  function jump(idx: number) { broadcast({ stepIdx: idx, running, startedAt }); }
  function nextStep() { if (stepIdx < AGENDA.length - 1) broadcast({ stepIdx: stepIdx + 1, running, startedAt }); }
  function toggleAttendee(userId: string) {
    const next = attendeeIds.includes(userId)
      ? attendeeIds.filter((id) => id !== userId)
      : [...attendeeIds, userId];
    broadcast({ stepIdx, running, startedAt, attendeeIds: next });
  }
  function setLeaderBroadcast(id: string | null) {
    broadcast({ stepIdx, running, startedAt, leaderId: id });
  }

  async function saveThreePs(next: ThreePs) {
    setThreePs(next);
    const body = `Purpose: ${next.purpose}\nProcess: ${next.process}\nPayoff: ${next.payoff}`;
    await supabase
      .from("section_content")
      .upsert(
        { org_id: orgId, section_key: "bloom_annual_three_ps", body },
        { onConflict: "org_id,section_key" }
      );
  }

  async function saveMeetingNotes(value: string) {
    setMeetingNotes(value);
    if (notesTimer.current) clearTimeout(notesTimer.current);
    notesTimer.current = setTimeout(async () => {
      await supabase
        .from("section_content")
        .upsert(
          { org_id: orgId, section_key: "bloom_annual_scratch_notes", body: value },
          { onConflict: "org_id,section_key" }
        );
    }, 600);
  }

  async function setRockStatus(scope: "year" | "next", rockId: string, status: Rock["status"]) {
    if (scope === "year") {
      setYearRocks(yearRocks.map((r) => (r.id === rockId ? { ...r, status } : r)));
    } else {
      setNextRocks(nextRocks.map((r) => (r.id === rockId ? { ...r, status } : r)));
    }
    await supabase.from("quarterly_priorities").update({ status }).eq("id", rockId);
  }

  async function addNextRock(title: string, ownerId: string | null, isCompany: boolean) {
    const t = title.trim();
    if (!t) return;
    const { data: rock, error } = await supabase
      .from("quarterly_priorities")
      .insert({
        org_id: orgId,
        title: t,
        quarter: data.nextQuarter,
        owner_user_id: ownerId,
        is_company_rock: isCompany,
        sort_order: nextRocks.length,
      })
      .select("id, title, status, is_company_rock, owner_user_id, quarter")
      .single();
    if (!error && rock) setNextRocks([...nextRocks, rock as Rock]);
  }

  async function archiveNextRock(id: string) {
    setNextRocks(nextRocks.filter((r) => r.id !== id));
    await supabase
      .from("quarterly_priorities")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  const elapsedMs = startedAt ? now - startedAt : 0;
  const elapsedMin = elapsedMs / 60000;
  const cumStart: number[] = AGENDA.reduce<number[]>((acc, a, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + AGENDA[i - 1].minutes);
    return acc;
  }, []);
  const stepElapsedMin = Math.max(0, elapsedMin - cumStart[stepIdx]);
  const stepMin = AGENDA[stepIdx].minutes;
  const stepFrac = Math.min(1, stepElapsedMin / stepMin);
  const overall = Math.min(1, elapsedMin / TOTAL_MIN);
  const overrun = elapsedMin > TOTAL_MIN;

  return (
    <div className="space-y-6 reveal max-w-6xl">
      <header className="space-y-2">
        <div className="section-label">Essential 3 — Meetings</div>
        <h1 className="text-4xl font-bold">Bloom Annual</h1>
        <p className="text-base" style={{ color: "var(--muted)" }}>
          The yearly off-site. Reviewing {data.year}, planning the year ahead.
        </p>
        {history.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer" style={{ color: "var(--muted)" }}>
              Recent annual meetings ({history.length})
            </summary>
            <ul className="mt-2 space-y-1">
              {history.map((m) => (
                <li key={m.id} className="text-xs" style={{ color: "var(--muted)" }}>
                  {new Date(m.started_at).toLocaleDateString()} · {m.stats.year_rocks_done ?? 0}/{m.stats.year_rocks_total ?? 0} rocks done
                </li>
              ))}
            </ul>
          </details>
        )}
      </header>

      <ThreePsBanner value={threePs} onSave={saveThreePs} />

      <div
        className="rounded-md border p-4 space-y-3 sticky top-0 z-10"
        style={{ borderColor: "var(--border)", background: "var(--bg)" }}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-3xl font-bold tabular-nums" style={{ color: overrun ? "var(--danger)" : "var(--accent)" }}>
            {fmtDuration(elapsedMs)}
          </div>
          <div className="text-sm" style={{ color: "var(--muted)" }}>
            of {Math.floor(TOTAL_MIN / 60)}h {TOTAL_MIN % 60}m total
          </div>
          <div className="flex-1" />
          <div className="text-xs" style={{ color: "var(--muted)" }}>
            {presence.length} in room
          </div>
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

        <div className="flex flex-wrap items-center gap-3 text-xs">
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
                <option key={m.user_id} value={m.user_id} className="bg-black">{memberLabel(m)}</option>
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
          >
            Notes
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span style={{ color: "var(--muted)" }}>Attendance:</span>
          {members.length === 0 && <span style={{ color: "var(--muted)" }}>No teammates yet.</span>}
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
              >
                {isLeader && "★ "}
                {memberLabel(m)}
              </button>
            );
          })}
          <span className="ml-2" style={{ color: "var(--muted)" }}>{attendeeIds.length} present</span>
        </div>

        <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--card)" }}>
          <div
            className="h-full transition-all"
            style={{ width: `${overall * 100}%`, background: overrun ? "var(--danger)" : "var(--accent)" }}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {AGENDA.map((s, i) => {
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

        <div className="flex items-center gap-3">
          <div className="text-xs" style={{ color: "var(--muted)" }}>
            {AGENDA[stepIdx].title}: {fmtDuration(Math.max(0, stepMin * 60000 - stepElapsedMin * 60000))} left
          </div>
          <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--card)" }}>
            <div className="h-full transition-all" style={{ width: `${stepFrac * 100}%`, background: stepFrac >= 1 ? "var(--danger)" : "var(--accent-secondary)" }} />
          </div>
          <button onClick={nextStep} className="text-xs px-3 py-1 rounded border" style={{ borderColor: "var(--border)", color: "var(--fg)" }}>
            Next →
          </button>
        </div>
      </div>

      <div className="min-h-[400px]">
        {AGENDA[stepIdx].key === "checkin" && <CheckInSection year={data.year} />}
        {AGENDA[stepIdx].key === "vision" && <VisionSection coreValues={data.coreValues} planSnapshot={data.planSnapshot} />}
        {AGENDA[stepIdx].key === "kpis" && <KPISection metrics={data.kpiMetrics} scores={data.kpiScores} anchors={data.quarterlyAnchors} />}
        {AGENDA[stepIdx].key === "year_rocks" && (
          <YearRocksSection rocks={yearRocks} members={members} year={data.year} onStatus={(id, s) => setRockStatus("year", id, s)} />
        )}
        {AGENDA[stepIdx].key === "oo" && <LongTermOOSection items={data.longTermOO} />}
        {AGENDA[stepIdx].key === "three_year" && <ThreeYearSection planSnapshot={data.planSnapshot} />}
        {AGENDA[stepIdx].key === "one_year" && <OneYearSection planSnapshot={data.planSnapshot} />}
        {AGENDA[stepIdx].key === "next_rocks" && (
          <NextRocksSection
            quarter={data.nextQuarter}
            rocks={nextRocks}
            members={members}
            currentUserId={currentUserId}
            onAdd={addNextRock}
            onStatus={(id, s) => setRockStatus("next", id, s)}
            onArchive={archiveNextRock}
          />
        )}
        {AGENDA[stepIdx].key === "cascade" && <CascadeSection orgId={orgId} />}
        {AGENDA[stepIdx].key === "wrapup" && (
          <WrapUpSection
            orgId={orgId}
            currentUserId={currentUserId}
            year={data.year}
            yearRocks={yearRocks}
            nextRocks={nextRocks}
            attendeeIds={attendeeIds}
            leaderId={leaderId}
            scratchNotes={meetingNotes}
            startedAt={startedAt}
            onSaved={(m) => setHistory([m, ...history])}
          />
        )}
      </div>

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

/* ─────── Sections ─────── */

function CheckInSection({ year }: { year: string }) {
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Annual Check-in</h2>
      <p style={{ color: "var(--muted)" }}>
        Each person shares: a personal high and low from {year}, a professional high and low, one regret, and one wish for the new year.
      </p>
      <ul className="text-sm space-y-1" style={{ color: "var(--muted)" }}>
        <li>· Don&apos;t skip the lows; the rest of the day depends on this honesty.</li>
        <li>· 5 to 7 minutes per person. Slow down.</li>
      </ul>
    </div>
  );
}

function VisionSection({ coreValues, planSnapshot }: { coreValues: CoreValue[]; planSnapshot: Record<string, string> }) {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Vision Review</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Read it aloud together. Ask: still true? Still ambitious? Still honest?
      </p>
      <Link
        href="/plan?mode=present"
        target="_blank"
        className="inline-block px-3 py-1.5 rounded-md text-xs font-bold"
        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
      >
        Open The Plan in a new tab →
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title={`Core Values (${coreValues.length})`}>
          {coreValues.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--muted)" }}>None set.</p>
          ) : (
            <ol className="space-y-1">
              {coreValues.map((v, i) => (
                <li key={v.id} className="text-sm">
                  <span className="font-bold mr-2" style={{ color: "var(--accent-secondary)" }}>{i + 1}.</span>
                  <span className="font-bold">{v.name}</span>
                  {v.description && <span style={{ color: "var(--muted)" }}> — {v.description}</span>}
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card title="5-Year Vision">
          <p className="text-sm whitespace-pre-wrap" style={{ color: planSnapshot["plan_5yr_vision"] ? "var(--fg)" : "var(--muted)" }}>
            {planSnapshot["plan_5yr_vision"] || "Not set yet."}
          </p>
        </Card>
      </div>
    </div>
  );
}

function KPISection({ metrics, scores, anchors }: { metrics: Metric[]; scores: Score[]; anchors: string[] }) {
  const scoreMap = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const s of scores) m.set(`${s.metric_id}|${s.period_start}`, s.value);
    return m;
  }, [scores]);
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

  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">KPI Annual Review</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Trailing {anchors.length} quarters. Look for the year-shape, not single-quarter noise.
      </p>
      {metrics.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          No quarterly KPIs defined.{" "}
          <Link href="/scorecard" style={{ color: "var(--accent-secondary)" }}>Open Scorecard →</Link>
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border" style={{ borderColor: "var(--border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "var(--card)" }}>
                <th className="p-2 text-left font-bold">Metric</th>
                <th className="p-2 text-left font-bold">Target</th>
                {anchors.map((a) => (
                  <th key={a} className="p-2 text-center font-bold" style={{ color: "var(--muted)" }}>
                    {formatPeriod("quarterly", a)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="p-2 font-bold">
                    {m.name}{m.unit && <span style={{ color: "var(--muted)" }}> ({m.unit})</span>}
                  </td>
                  <td className="p-2 text-xs" style={{ color: "var(--muted)" }}>
                    {m.target_value != null ? `${m.target_op === "gte" ? "≥" : m.target_op === "lte" ? "≤" : m.target_op === "eq" ? "=" : "↔"} ${m.target_value}` : "—"}
                  </td>
                  {anchors.map((a) => {
                    const v = scoreMap.get(`${m.id}|${a}`);
                    const ok = onTarget(m, v);
                    return (
                      <td key={a} className="p-2 text-center tabular-nums"
                          style={{ color: ok === false ? "var(--danger)" : ok === true ? "var(--accent)" : "var(--muted)" }}>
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
    </div>
  );
}

const ROCK_STATUS_COLOR: Record<Rock["status"], string> = {
  on_track: "var(--success)",
  off_track: "var(--warning)",
  done: "var(--accent)",
};

function YearRocksSection({
  rocks, members, year, onStatus,
}: {
  rocks: Rock[];
  members: OrgMember[];
  year: string;
  onStatus: (id: string, status: Rock["status"]) => void;
}) {
  const byQuarter = useMemo(() => {
    const m = new Map<string, Rock[]>();
    for (const r of rocks) {
      if (!m.has(r.quarter)) m.set(r.quarter, []);
      m.get(r.quarter)!.push(r);
    }
    return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [rocks]);

  const total = rocks.length;
  const done = rocks.filter((r) => r.status === "done").length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Year in Rocks · {year}</h2>
      <div className="rounded-md border p-3 inline-flex items-baseline gap-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <span className="text-3xl font-bold" style={{ color: pct >= 80 ? "var(--success)" : pct >= 50 ? "var(--warning)" : "var(--danger)" }}>
          {pct}%
        </span>
        <span className="text-xs" style={{ color: "var(--muted)" }}>
          {done} of {total} Rocks done across the year
        </span>
      </div>

      {byQuarter.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>No rocks recorded for {year}.</p>
      ) : (
        byQuarter.map(([quarter, qRocks]) => {
          const qDone = qRocks.filter((r) => r.status === "done").length;
          return (
            <section
              key={quarter}
              className="rounded-md border p-3 space-y-2"
              style={{ borderColor: "var(--border)", background: "var(--card)" }}
            >
              <div className="flex items-center justify-between">
                <div className="font-bold">{quarter}</div>
                <div className="text-xs" style={{ color: "var(--muted)" }}>{qDone}/{qRocks.length} done</div>
              </div>
              <ul className="space-y-1">
                {qRocks.map((r) => {
                  const owner = members.find((m) => m.user_id === r.owner_user_id);
                  return (
                    <li key={r.id} className="flex items-center gap-2 text-sm">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ background: ROCK_STATUS_COLOR[r.status] }} />
                      <span className="flex-1" style={{ textDecoration: r.status === "done" ? "line-through" : "none" }}>{r.title}</span>
                      {owner && <span className="text-xs" style={{ color: "var(--muted)" }}>{memberLabel(owner)}</span>}
                      <select
                        value={r.status}
                        onChange={(e) => onStatus(r.id, e.target.value as Rock["status"])}
                        className="bg-transparent border rounded px-2 py-0.5 text-xs"
                        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                      >
                        <option value="on_track" className="bg-black">On Track</option>
                        <option value="off_track" className="bg-black">Off Track</option>
                        <option value="done" className="bg-black">Done</option>
                      </select>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

function LongTermOOSection({ items }: { items: OOItem[] }) {
  const open = items.filter((i) => i.phase !== "solved" && i.phase !== "dropped");
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Long-Term O&O</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Heaviest section of the day. Top issues first. DDD each one to a Decision before moving on.
      </p>
      <Link
        href="/oo"
        target="_blank"
        className="inline-block px-3 py-1.5 rounded-md text-xs font-bold"
        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
      >
        Open full O&O list →
      </Link>
      <ul className="space-y-2 pt-2">
        {open.length === 0 && <li className="text-sm" style={{ color: "var(--muted)" }}>No long-term items.</li>}
        {open.slice(0, 15).map((i) => (
          <li key={i.id} className="flex items-center gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
            <span className="text-xs" style={{ color: "var(--muted)" }}>★ {i.priority}</span>
            <span className="flex-1 text-sm">{i.title}</span>
            <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--accent-secondary)" }}>{i.phase}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ThreeYearSection({ planSnapshot }: { planSnapshot: Record<string, string> }) {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">3-Year Future Refresh</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Where will the business be in three years? Refresh the numbers and the picture.
      </p>
      <Link
        href="/plan?mode=edit"
        target="_blank"
        className="inline-block px-3 py-1.5 rounded-md text-xs font-bold"
        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
      >
        Edit on The Plan →
      </Link>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Stat label="Revenue" value={planSnapshot["plan_3yr_revenue"] || "—"} />
        <Stat label="Profit" value={planSnapshot["plan_3yr_profit"] || "—"} />
        <Stat label="Measurables" value={planSnapshot["plan_3yr_measurables"] || "—"} />
      </div>
    </div>
  );
}

function OneYearSection({ planSnapshot }: { planSnapshot: Record<string, string> }) {
  const goals = (planSnapshot["plan_1yr_annual_goals"] || "").split("\n").filter((s) => s.trim());
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">1-Year Plan Refresh</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Set the financial targets and 3 to 7 annual goals for the next year.
      </p>
      <Link
        href="/plan?mode=edit"
        target="_blank"
        className="inline-block px-3 py-1.5 rounded-md text-xs font-bold"
        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
      >
        Edit on The Plan →
      </Link>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Stat label="Revenue" value={planSnapshot["plan_1yr_revenue"] || "—"} />
        <Stat label="Profit" value={planSnapshot["plan_1yr_profit"] || "—"} />
        <Stat label="Measurables" value={planSnapshot["plan_1yr_measurables"] || "—"} />
      </div>
      <Card title={`Annual Goals (${goals.length})`}>
        {goals.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--muted)" }}>No annual goals set.</p>
        ) : (
          <ol className="space-y-1 list-decimal list-inside text-sm">
            {goals.map((g, i) => <li key={i}>{g}</li>)}
          </ol>
        )}
      </Card>
    </div>
  );
}

const ROCK_LABEL: Record<Rock["status"], string> = {
  on_track: "On Track",
  off_track: "Off Track",
  done: "Done",
};

function NextRocksSection({
  quarter, rocks, members, currentUserId, onAdd, onStatus, onArchive,
}: {
  quarter: string;
  rocks: Rock[];
  members: OrgMember[];
  currentUserId: string;
  onAdd: (title: string, ownerId: string | null, isCompany: boolean) => void;
  onStatus: (id: string, status: Rock["status"]) => void;
  onArchive: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [ownerId, setOwnerId] = useState<string | null>(currentUserId || null);
  const [isCompany, setIsCompany] = useState(false);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Q1 Rocks · {quarter}</h2>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Kick off the year. 3 to 7 Rocks for the next 90 days.
      </p>
      <div className="rounded-md border p-4 space-y-2" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="flex flex-wrap gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && title.trim()) {
                onAdd(title, ownerId, isCompany);
                setTitle("");
                setIsCompany(false);
              }
            }}
            placeholder="New Rock for Q1…"
            className="flex-1 min-w-[260px] bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <select
            value={ownerId ?? ""}
            onChange={(e) => setOwnerId(e.target.value || null)}
            className="bg-transparent border rounded-md px-2 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          >
            <option value="" className="bg-black">Unassigned</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id} className="bg-black">{memberLabel(m)}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
            <input type="checkbox" checked={isCompany} onChange={(e) => setIsCompany(e.target.checked)} />
            Company Rock
          </label>
          <button
            onClick={() => {
              if (!title.trim()) return;
              onAdd(title, ownerId, isCompany);
              setTitle("");
              setIsCompany(false);
            }}
            disabled={!title.trim()}
            className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Add Rock
          </button>
        </div>
      </div>

      <div className="rounded-md border p-3 inline-flex items-baseline gap-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <span className="text-2xl font-bold" style={{ color: rocks.length >= 3 && rocks.length <= 7 ? "var(--success)" : "var(--warning)" }}>
          {rocks.length}
        </span>
        <span className="text-xs" style={{ color: "var(--muted)" }}>Rocks set · target 3–7</span>
      </div>

      {rocks.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>No Rocks set for {quarter} yet.</p>
      ) : (
        <ul className="space-y-2">
          {rocks.map((r) => {
            const owner = members.find((m) => m.user_id === r.owner_user_id);
            return (
              <li key={r.id} className="flex items-center gap-3 p-3 rounded border" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: ROCK_STATUS_COLOR[r.status] }} />
                <span className="flex-1 text-sm">{r.title}</span>
                {r.is_company_rock && <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>Company</span>}
                {owner && <span className="text-xs" style={{ color: "var(--muted)" }}>{memberLabel(owner)}</span>}
                <select
                  value={r.status}
                  onChange={(e) => onStatus(r.id, e.target.value as Rock["status"])}
                  className="bg-transparent border rounded-md px-2 py-1 text-xs"
                  style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                >
                  <option value="on_track" className="bg-black">{ROCK_LABEL.on_track}</option>
                  <option value="off_track" className="bg-black">{ROCK_LABEL.off_track}</option>
                  <option value="done" className="bg-black">{ROCK_LABEL.done}</option>
                </select>
                <button
                  onClick={() => onArchive(r.id)}
                  className="text-xs"
                  style={{ color: "var(--muted)" }}
                  title="Remove"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CascadeSection({ orgId }: { orgId: string }) {
  const [body, setBody] = useState("");
  const [loaded, setLoaded] = useState(false);
  const supabase = useMemo(() => createClient(), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("section_content")
      .select("body")
      .eq("org_id", orgId)
      .eq("section_key", "bloom_annual_cascade")
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setBody(data?.body ?? "");
        setLoaded(true);
      });
    return () => { cancelled = true; };
  }, [orgId, supabase]);

  function onChange(v: string) {
    setBody(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      await supabase
        .from("section_content")
        .upsert(
          { org_id: orgId, section_key: "bloom_annual_cascade", body: v },
          { onConflict: "org_id,section_key" }
        );
    }, 600);
  }

  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">Cascade & Next Steps</h2>
      <p style={{ color: "var(--muted)" }}>
        What does the rest of the company need to hear after today? What are the first-week actions?
      </p>
      <textarea
        value={body}
        onChange={(e) => onChange(e.target.value)}
        rows={10}
        placeholder={loaded ? "Cascading messages and immediate next steps…" : "Loading…"}
        disabled={!loaded}
        className="w-full bg-transparent border rounded-md p-3 text-sm leading-relaxed"
        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
      />
    </div>
  );
}

function WrapUpSection({
  orgId, currentUserId, year, yearRocks, nextRocks, attendeeIds, leaderId, scratchNotes, startedAt, onSaved,
}: {
  orgId: string;
  currentUserId: string;
  year: string;
  yearRocks: Rock[];
  nextRocks: Rock[];
  attendeeIds: string[];
  leaderId: string | null;
  scratchNotes: string;
  startedAt: number | null;
  onSaved: (m: RecentMeeting) => void;
}) {
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  const yearTotal = yearRocks.length;
  const yearDone = yearRocks.filter((r) => r.status === "done").length;
  const pct = yearTotal === 0 ? 0 : Math.round((yearDone / yearTotal) * 100);

  async function saveMeeting() {
    setBusy(true);
    const stats: Record<string, number | string | null> = {
      year: parseInt(year, 10),
      year_rocks_total: yearTotal,
      year_rocks_done: yearDone,
      year_rocks_done_pct: pct,
      next_rocks_set: nextRocks.length,
      leader_user_id: leaderId,
    };
    const combinedNotes = [notes.trim(), scratchNotes.trim()].filter(Boolean).join("\n\n---\n\n") || null;
    const startedIso = startedAt ? new Date(startedAt).toISOString() : new Date().toISOString();
    const { data: meeting, error } = await supabase
      .from("meetings")
      .insert({
        org_id: orgId,
        kind: "bloom_annual",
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
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Rate the year, save the record, schedule the cascade.
      </p>

      <div className="grid grid-cols-3 gap-3">
        <Stat label={`${year} Rocks done`} value={`${yearDone}/${yearTotal}`} />
        <Stat label="Year score" value={`${pct}%`} accent={pct < 80} />
        <Stat label="Q1 Rocks set" value={nextRocks.length} />
      </div>

      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="section-label">Your rating</div>
        <div className="flex gap-1 flex-wrap">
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
          placeholder="Optional comment…"
          className="w-full bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </div>

      <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
        <div className="section-label">Final cascading messages</div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={saved}
          placeholder="What does the rest of the company need to know?"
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
          {saved ? "Meeting saved ✓" : busy ? "Saving…" : "Save & end meeting"}
        </button>
        <span className="text-xs" style={{ color: "var(--muted)" }}>
          {attendeeIds.length} attendees recorded
        </span>
      </div>
    </div>
  );
}

/* ─────── primitives ─────── */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      className="rounded-md border p-4 space-y-2"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="section-label">{title}</div>
      {children}
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: number | string; accent?: boolean }) {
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
    ["purpose", "Purpose", "Why we're here for two days"],
    ["process", "Process", "How we'll work through 12 hours"],
    ["payoff", "Payoff", "What success looks like by the end"],
  ];

  if (editing) {
    return (
      <div
        className="rounded-md border p-4 space-y-3"
        style={{ borderColor: "var(--accent-secondary)", background: "var(--card)" }}
      >
        <div className="section-label">Three P&apos;s</div>
        {fields.map(([k, label, placeholder]) => (
          <div key={k} className="flex gap-3 items-start">
            <div className="text-xs font-bold w-20 pt-2" style={{ color: "var(--accent-secondary)" }}>{label}</div>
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
        <div className="section-label">Three P&apos;s</div>
        <button onClick={() => setEditing(true)} className="text-xs" style={{ color: "var(--muted)" }}>
          {empty ? "Set" : "Edit"}
        </button>
      </div>
      {empty ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Declare Purpose, Process, and Payoff for the off-site before starting.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-4 text-sm">
          {fields.map(([k, label]) => (
            <div key={k}>
              <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>{label}</div>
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
