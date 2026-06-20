"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { type Cadence, formatPeriod } from "@/lib/dates";

export type Metric = {
  id: string;
  owner_user_id: string | null;
  name: string;
  unit: string | null;
  target_op: "gte" | "lte" | "eq" | "between";
  target_value: number | null;
  target_value_max: number | null;
  sort_order: number;
  cadence: Cadence;
};

export type Score = {
  id: string;
  metric_id: string;
  period_start: string;
  value: number | null;
};

type Props = {
  orgId: string;
  currentUserId: string;
  anchorsByCadence: Record<Cadence, string[]>;
  initialMetrics: Metric[];
  initialScores: Score[];
};

const CADENCE_LABEL: Record<Cadence, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
};

function targetLabel(m: Metric): string {
  if (m.target_value == null) return "—";
  const u = m.unit ?? "";
  switch (m.target_op) {
    case "gte": return `≥ ${m.target_value}${u}`;
    case "lte": return `≤ ${m.target_value}${u}`;
    case "eq":  return `= ${m.target_value}${u}`;
    case "between": return `${m.target_value}–${m.target_value_max ?? "?"}${u}`;
  }
}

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

export default function ScorecardClient({
  orgId, currentUserId, anchorsByCadence, initialMetrics, initialScores,
}: Props) {
  const [metrics, setMetrics] = useState<Metric[]>(initialMetrics);
  const [scores, setScores] = useState<Score[]>(initialScores);
  const [showAdd, setShowAdd] = useState(false);

  const cadences: Cadence[] = ["daily", "weekly", "monthly", "quarterly"];
  const defaultCadence: Cadence =
    cadences.find((c) => metrics.some((m) => m.cadence === c)) ?? "weekly";
  const [cadence, setCadence] = useState<Cadence>(defaultCadence);

  const supabase = createClient();
  const anchors = anchorsByCadence[cadence];
  const visibleMetrics = metrics.filter((m) => m.cadence === cadence);

  const scoreMap = useMemo(() => {
    const m = new Map<string, Score>();
    for (const s of scores) m.set(`${s.metric_id}|${s.period_start}`, s);
    return m;
  }, [scores]);

  async function setCell(metricId: string, period: string, raw: string) {
    const value = raw === "" ? null : Number(raw);
    if (raw !== "" && Number.isNaN(value)) return;
    const key = `${metricId}|${period}`;
    const existing = scoreMap.get(key);

    if (existing) {
      const prev = scores;
      setScores(scores.map((s) => (s.id === existing.id ? { ...s, value } : s)));
      const { error } = await supabase
        .from("scorecard_scores")
        .update({ value })
        .eq("id", existing.id);
      if (error) setScores(prev);
    } else {
      const { data, error } = await supabase
        .from("scorecard_scores")
        .insert({ org_id: orgId, metric_id: metricId, period_start: period, value })
        .select("id, metric_id, period_start, value")
        .single();
      if (!error && data) setScores([...scores, data as Score]);
    }
  }

  async function archiveMetric(id: string) {
    const prev = metrics;
    setMetrics(metrics.filter((m) => m.id !== id));
    const { error } = await supabase
      .from("scorecard_metrics")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    if (error) setMetrics(prev);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-md border p-0.5" style={{ borderColor: "var(--border)" }}>
          {cadences.map((c) => {
            const count = metrics.filter((m) => m.cadence === c).length;
            return (
              <button
                key={c}
                onClick={() => setCadence(c)}
                className="px-3 py-1 rounded text-xs font-bold"
                style={{
                  background: cadence === c ? "var(--accent)" : "transparent",
                  color: cadence === c ? "var(--on-accent)" : "var(--muted)",
                }}
              >
                {CADENCE_LABEL[c]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border" style={{ borderColor: "var(--border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: "var(--card)" }}>
              <th className="p-3 font-bold sticky left-0" style={{ background: "var(--card)" }}>Metric</th>
              <th className="p-3 font-bold whitespace-nowrap">Target</th>
              {anchors.map((a) => (
                <th key={a} className="p-3 font-bold text-center whitespace-nowrap" style={{ color: "var(--muted)" }}>
                  {formatPeriod(cadence, a)}
                </th>
              ))}
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {visibleMetrics.length === 0 && (
              <tr>
                <td colSpan={anchors.length + 3} className="p-6 text-center" style={{ color: "var(--muted)" }}>
                  No {CADENCE_LABEL[cadence].toLowerCase()} metrics yet. Add one below.
                </td>
              </tr>
            )}
            {visibleMetrics.map((m) => (
              <tr key={m.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                <td className="p-3 sticky left-0" style={{ background: "var(--bg)" }}>
                  <div className="font-bold">{m.name}</div>
                  {m.unit && <div className="text-xs" style={{ color: "var(--muted)" }}>{m.unit}</div>}
                </td>
                <td className="p-3 whitespace-nowrap text-xs" style={{ color: "var(--muted)" }}>
                  {targetLabel(m)}
                </td>
                {anchors.map((a) => {
                  const s = scoreMap.get(`${m.id}|${a}`);
                  const ok = isOnTarget(m, s?.value);
                  return (
                    <td key={a} className="p-1 text-center">
                      <input
                        type="number"
                        defaultValue={s?.value ?? ""}
                        onBlur={(e) => setCell(m.id, a, e.target.value)}
                        className="w-16 bg-transparent border rounded px-1 py-1 text-center text-sm"
                        style={{
                          borderColor: "var(--border)",
                          color: ok === false ? "var(--danger)" : ok === true ? "var(--accent)" : "var(--fg)",
                        }}
                      />
                    </td>
                  );
                })}
                <td className="p-3">
                  <button
                    onClick={() => archiveMetric(m.id)}
                    className="text-xs"
                    style={{ color: "var(--muted)" }}
                    title="Archive metric"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd ? (
        <AddMetricForm
          orgId={orgId}
          currentUserId={currentUserId}
          defaultCadence={cadence}
          sortOrder={metrics.length}
          onAdd={(m) => { setMetrics([...metrics, m]); setCadence(m.cadence); setShowAdd(false); }}
          onCancel={() => setShowAdd(false)}
        />
      ) : (
        <button
          onClick={() => setShowAdd(true)}
          className="px-4 py-2 rounded-md text-sm font-bold"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          + Add metric
        </button>
      )}
    </div>
  );
}

function AddMetricForm({
  orgId, currentUserId, defaultCadence, sortOrder, onAdd, onCancel,
}: {
  orgId: string;
  currentUserId: string;
  defaultCadence: Cadence;
  sortOrder: number;
  onAdd: (m: Metric) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [op, setOp] = useState<Metric["target_op"]>("gte");
  const [val, setVal] = useState("");
  const [valMax, setValMax] = useState("");
  const [metricCadence, setMetricCadence] = useState<Cadence>(defaultCadence);
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function submit() {
    if (!name.trim()) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("scorecard_metrics")
      .insert({
        org_id: orgId,
        owner_user_id: currentUserId,
        name: name.trim(),
        unit: unit.trim() || null,
        target_op: op,
        target_value: val === "" ? null : Number(val),
        target_value_max: op === "between" && valMax !== "" ? Number(valMax) : null,
        sort_order: sortOrder,
        cadence: metricCadence,
      })
      .select("id, owner_user_id, name, unit, target_op, target_value, target_value_max, sort_order, cadence")
      .single();
    setBusy(false);
    if (!error && data) onAdd(data as Metric);
  }

  return (
    <div className="rounded-md border p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--card)" }}>
      <div className="flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Metric name"
          className="flex-1 min-w-[200px] bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
        <select
          value={metricCadence}
          onChange={(e) => setMetricCadence(e.target.value as Cadence)}
          className="bg-transparent border rounded-md px-2 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          <option value="daily" className="bg-black">Daily</option>
          <option value="weekly" className="bg-black">Weekly</option>
          <option value="monthly" className="bg-black">Monthly</option>
          <option value="quarterly" className="bg-black">Quarterly</option>
        </select>
        <input
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Unit"
          className="w-24 bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
        <select
          value={op}
          onChange={(e) => setOp(e.target.value as Metric["target_op"])}
          className="bg-transparent border rounded-md px-2 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          <option value="gte" className="bg-black">≥</option>
          <option value="lte" className="bg-black">≤</option>
          <option value="eq" className="bg-black">=</option>
          <option value="between" className="bg-black">between</option>
        </select>
        <input
          type="number"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="Target"
          className="w-24 bg-transparent border rounded-md px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
        {op === "between" && (
          <input
            type="number"
            value={valMax}
            onChange={(e) => setValMax(e.target.value)}
            placeholder="Max"
            className="w-24 bg-transparent border rounded-md px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
        )}
      </div>
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={busy || !name.trim()}
          className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          Add metric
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
