"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";

export type CoreValue = { id: string; name: string; description: string | null; sort_order: number };
export type Seat = { id: string; title: string; occupant_user_id: string | null };
export type Rating = "plus" | "check" | "minus";

export type Assessment = {
  id: string;
  person_user_id: string;
  seat_id: string | null;
  assessor_user_id: string | null;
  assessment_date: string;
  value_ratings: Record<string, Rating>;
  gwc_get: boolean | null;
  gwc_want: boolean | null;
  gwc_capacity: boolean | null;
  notes: string | null;
  created_at: string;
};

type Props = {
  orgId: string;
  currentUserId: string;
  members: OrgMember[];
  coreValues: CoreValue[];
  seats: Seat[];
  initialAssessments: Assessment[];
};

const RATING_LABEL: Record<Rating, string> = { plus: "+", check: "√", minus: "−" };
const RATING_COLOR: Record<Rating, string> = {
  plus: "var(--success)",
  check: "var(--muted)",
  minus: "var(--warning)",
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function RPRSClient({
  orgId, currentUserId, members, coreValues, seats, initialAssessments,
}: Props) {
  const [assessments, setAssessments] = useState<Assessment[]>(initialAssessments);
  const [expanded, setExpanded] = useState<string | null>(null);
  const supabase = createClient();

  // Latest assessment per person.
  const latestByPerson = useMemo(() => {
    const m = new Map<string, Assessment>();
    for (const a of assessments) {
      const existing = m.get(a.person_user_id);
      if (!existing || a.assessment_date > existing.assessment_date) m.set(a.person_user_id, a);
    }
    return m;
  }, [assessments]);

  async function saveAssessment(personId: string, input: {
    seat_id: string | null;
    value_ratings: Record<string, Rating>;
    gwc_get: boolean | null;
    gwc_want: boolean | null;
    gwc_capacity: boolean | null;
    notes: string | null;
  }) {
    const { data, error } = await supabase
      .from("rprs_assessments")
      .insert({
        org_id: orgId,
        person_user_id: personId,
        assessor_user_id: currentUserId,
        assessment_date: todayIso(),
        ...input,
      })
      .select("id, person_user_id, seat_id, assessor_user_id, assessment_date, value_ratings, gwc_get, gwc_want, gwc_capacity, notes, created_at")
      .single();
    if (!error && data) {
      setAssessments([data as Assessment, ...assessments]);
      setExpanded(null);
    }
  }

  if (coreValues.length === 0) {
    return (
      <div
        className="rounded-md border p-6 text-center"
        style={{ borderColor: "var(--border)", background: "var(--card)" }}
      >
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Define Core Values first on{" "}
          <a href="/plan" style={{ color: "var(--accent-secondary)" }}>The Plan</a>
          {" "}before assessing teammates.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {members.length === 0 && (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          No teammates to assess.
        </p>
      )}

      {members.map((m) => {
        const latest = latestByPerson.get(m.user_id);
        const seat = latest?.seat_id ? seats.find((s) => s.id === latest.seat_id) : seats.find((s) => s.occupant_user_id === m.user_id);
        const isOpen = expanded === m.user_id;
        return (
          <section
            key={m.user_id}
            className="rounded-lg border"
            style={{ borderColor: "var(--border)", background: "var(--card)" }}
          >
            <button
              onClick={() => setExpanded(isOpen ? null : m.user_id)}
              className="w-full text-left p-4 flex flex-wrap items-center gap-3"
            >
              <span className="text-xs leading-none" style={{ color: "var(--muted)" }}>
                {isOpen ? "▼" : "▶"}
              </span>
              <div className="flex-1">
                <div className="font-bold">{memberLabel(m)}</div>
                {seat && (
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    {seat.title}
                  </div>
                )}
              </div>
              {latest ? (
                <AssessmentSummary latest={latest} coreValues={coreValues} />
              ) : (
                <span className="text-xs" style={{ color: "var(--muted)" }}>Not assessed</span>
              )}
            </button>

            {isOpen && (
              <div className="border-t p-4" style={{ borderColor: "var(--border)" }}>
                <AssessmentForm
                  personId={m.user_id}
                  coreValues={coreValues}
                  seats={seats}
                  latest={latest}
                  defaultSeatId={seat?.id ?? null}
                  onSave={(input) => saveAssessment(m.user_id, input)}
                  onCancel={() => setExpanded(null)}
                />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function AssessmentSummary({ latest, coreValues }: { latest: Assessment; coreValues: CoreValue[] }) {
  const ratings = coreValues.map((v) => latest.value_ratings[v.id] ?? null);
  const gwcAll = latest.gwc_get && latest.gwc_want && latest.gwc_capacity;
  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="flex gap-0.5">
        {ratings.map((r, i) => (
          <span
            key={i}
            className="inline-flex items-center justify-center w-5 h-5 rounded text-[11px] font-bold"
            style={{
              background: r ? RATING_COLOR[r] : "var(--border)",
              color: r ? "var(--on-accent)" : "var(--muted)",
            }}
            title={`${coreValues[i].name}: ${r ? RATING_LABEL[r] : "—"}`}
          >
            {r ? RATING_LABEL[r] : "·"}
          </span>
        ))}
      </div>
      <span
        className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded"
        style={{
          background: gwcAll ? "var(--success)" : "var(--warning)",
          color: "var(--on-accent)",
        }}
      >
        GWC {gwcAll ? "✓" : "?"}
      </span>
      <span style={{ color: "var(--muted)" }}>{latest.assessment_date}</span>
    </div>
  );
}

function AssessmentForm({
  personId, coreValues, seats, latest, defaultSeatId, onSave, onCancel,
}: {
  personId: string;
  coreValues: CoreValue[];
  seats: Seat[];
  latest: Assessment | undefined;
  defaultSeatId: string | null;
  onSave: (input: {
    seat_id: string | null;
    value_ratings: Record<string, Rating>;
    gwc_get: boolean | null;
    gwc_want: boolean | null;
    gwc_capacity: boolean | null;
    notes: string | null;
  }) => void;
  onCancel: () => void;
}) {
  const [seatId, setSeatId] = useState<string | null>(defaultSeatId);
  const [ratings, setRatings] = useState<Record<string, Rating>>(latest?.value_ratings ?? {});
  const [getIt, setGetIt] = useState<boolean | null>(latest?.gwc_get ?? null);
  const [wantIt, setWantIt] = useState<boolean | null>(latest?.gwc_want ?? null);
  const [capacity, setCapacity] = useState<boolean | null>(latest?.gwc_capacity ?? null);
  const [notes, setNotes] = useState(latest?.notes ?? "");

  function setRating(valueId: string, r: Rating) {
    setRatings({ ...ratings, [valueId]: r });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          Seat
        </div>
        <select
          value={seatId ?? ""}
          onChange={(e) => setSeatId(e.target.value || null)}
          className="bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          <option value="" className="bg-black">— No seat —</option>
          {seats.map((s) => (
            <option key={s.id} value={s.id} className="bg-black">{s.title}</option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          Core Values fit
        </div>
        <ul className="space-y-2">
          {coreValues.map((v) => (
            <li key={v.id} className="flex items-center gap-3">
              <span className="flex-1 text-sm">
                <span className="font-bold">{v.name}</span>
                {v.description && (
                  <span style={{ color: "var(--muted)" }}> — {v.description}</span>
                )}
              </span>
              <div className="flex gap-1">
                {(["plus", "check", "minus"] as Rating[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRating(v.id, r)}
                    className="w-9 h-9 rounded text-sm font-bold"
                    style={{
                      background: ratings[v.id] === r ? RATING_COLOR[r] : "transparent",
                      color: ratings[v.id] === r ? "var(--on-accent)" : "var(--muted)",
                      border: `1px solid ${ratings[v.id] === r ? RATING_COLOR[r] : "var(--border)"}`,
                    }}
                  >
                    {RATING_LABEL[r]}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          GWC — for this seat
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <YesNo label="Get it" value={getIt} onChange={setGetIt} />
          <YesNo label="Want it" value={wantIt} onChange={setWantIt} />
          <YesNo label="Capacity" value={capacity} onChange={setCapacity} />
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          Notes
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Specific behaviors, evidence, follow-up actions…"
          rows={3}
          className="w-full bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          onClick={() =>
            onSave({
              seat_id: seatId,
              value_ratings: ratings,
              gwc_get: getIt,
              gwc_want: wantIt,
              gwc_capacity: capacity,
              notes: notes.trim() || null,
            })
          }
          className="px-4 py-2 rounded-md text-sm font-bold"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          Save assessment
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 rounded-md text-sm border"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div
      className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
      style={{ borderColor: "var(--border)" }}
    >
      <span>{label}</span>
      <div className="flex gap-1">
        <button
          onClick={() => onChange(true)}
          className="px-3 py-1 rounded text-xs font-bold"
          style={{
            background: value === true ? "var(--success)" : "transparent",
            color: value === true ? "var(--on-accent)" : "var(--muted)",
            border: `1px solid ${value === true ? "var(--success)" : "var(--border)"}`,
          }}
        >
          Yes
        </button>
        <button
          onClick={() => onChange(false)}
          className="px-3 py-1 rounded text-xs font-bold"
          style={{
            background: value === false ? "var(--warning)" : "transparent",
            color: value === false ? "var(--on-accent)" : "var(--muted)",
            border: `1px solid ${value === false ? "var(--warning)" : "var(--border)"}`,
          }}
        >
          No
        </button>
      </div>
    </div>
  );
}
