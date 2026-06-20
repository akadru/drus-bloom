"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export const PLAN_KEYS = [
  "plan_what",
  "plan_how",
  "plan_why",
  "plan_5yr_vision",
  "plan_3yr_future_date",
  "plan_3yr_revenue",
  "plan_3yr_profit",
  "plan_3yr_measurables",
  "plan_3yr_possibilities",
  "plan_marketing_ideal_client",
  "plan_marketing_differentiators",
  "plan_marketing_proven_process",
  "plan_marketing_guarantee",
  "plan_1yr_future_date",
  "plan_1yr_revenue",
  "plan_1yr_profit",
  "plan_1yr_measurables",
  "plan_1yr_annual_goals",
  "plan_90day_future_date",
  "plan_90day_revenue",
  "plan_90day_profit",
  "plan_90day_measurables",
];

export type PlanCoreValue = { id: string; name: string; description: string | null; sort_order: number };
type Rock = { id: string; title: string; status: "on_track" | "off_track" | "done"; is_company_rock: boolean };

type Props = {
  orgId: string;
  quarter: string;
  initialSections: Record<string, string>;
  initialCoreValues: PlanCoreValue[];
  quarterlyPriorities: Rock[];
};

type Tab = "future" | "short";
type Mode = "edit" | "present";

export default function GrowthPlanClient({
  orgId, quarter, initialSections, initialCoreValues, quarterlyPriorities,
}: Props) {
  const [tab, setTab] = useState<Tab>("future");
  const [mode, setMode] = useState<Mode>("edit");
  const [sections, setSections] = useState<Record<string, string>>(initialSections);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);

  const supabase = useMemo(() => createClient(), []);

  // Per-key debounce timers.
  const timers = useRef<Record<string, ReturnType<typeof setTimeout> | null>>({});

  function setField(key: string, value: string) {
    setSections((prev) => ({ ...prev, [key]: value }));
    if (timers.current[key]) clearTimeout(timers.current[key]!);
    setSaving(true);
    timers.current[key] = setTimeout(async () => {
      const { error } = await supabase
        .from("section_content")
        .upsert({ org_id: orgId, section_key: key, body: value }, { onConflict: "org_id,section_key" });
      setSaving(false);
      if (!error) setSavedAt(new Date());
    }, 600);
  }

  const get = (key: string) => sections[key] ?? "";
  const readOnly = mode === "present";

  return (
    <div className="space-y-6 reveal max-w-6xl">
      <header className="space-y-3">
        <div className="section-label">Essential 1 — Growth Plan</div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-4xl font-bold">The Plan</h1>
          <div className="flex items-center gap-3 text-xs" style={{ color: "var(--muted)" }}>
            {saving ? "Saving…" : savedAt ? `Saved ${savedAt.toLocaleTimeString()}` : "Autosaves"}
            <div className="flex gap-1 rounded-md border" style={{ borderColor: "var(--border)" }}>
              <ModeBtn active={mode === "edit"} onClick={() => setMode("edit")}>Edit</ModeBtn>
              <ModeBtn active={mode === "present"} onClick={() => setMode("present")}>Presentation</ModeBtn>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <TabBtn active={tab === "future"} onClick={() => setTab("future")}>Future Focus</TabBtn>
          <TabBtn active={tab === "short"} onClick={() => setTab("short")}>Short-Term Focus</TabBtn>
        </div>
      </header>

      {tab === "future" ? (
        <div className="space-y-4">
          <CoreValuesCard orgId={orgId} initial={initialCoreValues} readOnly={readOnly} />

          <Card title="What / How / Why">
            <Field label="What" value={get("plan_what")} onChange={(v) => setField("plan_what", v)} readOnly={readOnly} />
            <Field label="How" value={get("plan_how")} onChange={(v) => setField("plan_how", v)} readOnly={readOnly} />
            <Field label="Why" value={get("plan_why")} onChange={(v) => setField("plan_why", v)} readOnly={readOnly} />
          </Card>

          <Card title="5-Year Vision">
            <TextArea
              value={get("plan_5yr_vision")}
              onChange={(v) => setField("plan_5yr_vision", v)}
              readOnly={readOnly}
              placeholder="Where the business is in five years."
              rows={5}
            />
          </Card>

          <Card title="3-Year Future">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <Field label="Future date" value={get("plan_3yr_future_date")} onChange={(v) => setField("plan_3yr_future_date", v)} readOnly={readOnly} placeholder="YYYY-MM-DD" />
              <Field label="Revenue" value={get("plan_3yr_revenue")} onChange={(v) => setField("plan_3yr_revenue", v)} readOnly={readOnly} />
              <Field label="Profit" value={get("plan_3yr_profit")} onChange={(v) => setField("plan_3yr_profit", v)} readOnly={readOnly} />
              <Field label="Measurables" value={get("plan_3yr_measurables")} onChange={(v) => setField("plan_3yr_measurables", v)} readOnly={readOnly} />
            </div>
            <ListField
              label="Future possibilities"
              value={get("plan_3yr_possibilities")}
              onChange={(v) => setField("plan_3yr_possibilities", v)}
              readOnly={readOnly}
            />
          </Card>

          <Card title="Marketing Strategy">
            <Field label="Ideal client" value={get("plan_marketing_ideal_client")} onChange={(v) => setField("plan_marketing_ideal_client", v)} readOnly={readOnly} />
            <ListField
              label="Differentiators"
              value={get("plan_marketing_differentiators")}
              onChange={(v) => setField("plan_marketing_differentiators", v)}
              readOnly={readOnly}
            />
            <TextArea
              label="Proven process"
              value={get("plan_marketing_proven_process")}
              onChange={(v) => setField("plan_marketing_proven_process", v)}
              readOnly={readOnly}
              rows={3}
            />
            <Field label="Guarantee" value={get("plan_marketing_guarantee")} onChange={(v) => setField("plan_marketing_guarantee", v)} readOnly={readOnly} />
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="1-Year Plan">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Future date" value={get("plan_1yr_future_date")} onChange={(v) => setField("plan_1yr_future_date", v)} readOnly={readOnly} placeholder="YYYY-MM-DD" />
              <Field label="Revenue" value={get("plan_1yr_revenue")} onChange={(v) => setField("plan_1yr_revenue", v)} readOnly={readOnly} />
              <Field label="Profit" value={get("plan_1yr_profit")} onChange={(v) => setField("plan_1yr_profit", v)} readOnly={readOnly} />
              <Field label="Measurables" value={get("plan_1yr_measurables")} onChange={(v) => setField("plan_1yr_measurables", v)} readOnly={readOnly} />
            </div>
            <ListField
              label="Annual Goals"
              value={get("plan_1yr_annual_goals")}
              onChange={(v) => setField("plan_1yr_annual_goals", v)}
              readOnly={readOnly}
            />
          </Card>

          <Card title={`90-Day Plan — ${quarter}`}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Future date" value={get("plan_90day_future_date")} onChange={(v) => setField("plan_90day_future_date", v)} readOnly={readOnly} placeholder="YYYY-MM-DD" />
              <Field label="Revenue" value={get("plan_90day_revenue")} onChange={(v) => setField("plan_90day_revenue", v)} readOnly={readOnly} />
              <Field label="Profit" value={get("plan_90day_profit")} onChange={(v) => setField("plan_90day_profit", v)} readOnly={readOnly} />
              <Field label="Measurables" value={get("plan_90day_measurables")} onChange={(v) => setField("plan_90day_measurables", v)} readOnly={readOnly} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="section-label">Quarterly Priorities</div>
                <Link href="/priorities" className="text-xs" style={{ color: "var(--accent-secondary)" }}>
                  Manage →
                </Link>
              </div>
              {quarterlyPriorities.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  No priorities set for this quarter yet.
                </p>
              ) : (
                <ul className="space-y-1">
                  {quarterlyPriorities.map((r) => (
                    <li key={r.id} className="flex items-center gap-2 text-sm">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{
                          background:
                            r.status === "done"
                              ? "var(--accent)"
                              : r.status === "on_track"
                              ? "var(--success)"
                              : "var(--warning)",
                        }}
                      />
                      <span className="flex-1">{r.title}</span>
                      {r.is_company_rock && (
                        <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                          Company
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ─────── primitives ─────── */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      className="rounded-lg border p-5 space-y-4"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field({
  label, value, onChange, readOnly, placeholder,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      {label && (
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          {label}
        </div>
      )}
      {readOnly ? (
        <div className="text-sm py-1.5" style={{ color: value ? "var(--fg)" : "var(--muted)" }}>
          {value || "—"}
        </div>
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent border rounded-md px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      )}
    </div>
  );
}

function TextArea({
  label, value, onChange, readOnly, placeholder, rows = 3,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <div className="space-y-1">
      {label && (
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          {label}
        </div>
      )}
      {readOnly ? (
        <div
          className="text-sm py-1.5 whitespace-pre-wrap"
          style={{ color: value ? "var(--fg)" : "var(--muted)" }}
        >
          {value || "—"}
        </div>
      ) : (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          className="w-full bg-transparent border rounded-md px-3 py-2 text-sm leading-relaxed"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        />
      )}
    </div>
  );
}

function ListField({
  label, value, onChange, readOnly,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
}) {
  const items = value ? value.split("\n") : [];
  const setItems = (next: string[]) => onChange(next.join("\n"));

  if (readOnly) {
    const visible = items.filter((s) => s.trim());
    return (
      <div className="space-y-1">
        <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
          {label}
        </div>
        {visible.length === 0 ? (
          <div className="text-sm" style={{ color: "var(--muted)" }}>—</div>
        ) : (
          <ol className="space-y-1 list-decimal list-inside text-sm">
            {visible.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
        {label}
      </div>
      <div className="space-y-1.5">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-xs w-4 text-right" style={{ color: "var(--muted)" }}>{i + 1}.</span>
            <input
              value={item}
              onChange={(e) => {
                const next = [...items];
                next[i] = e.target.value;
                setItems(next);
              }}
              className="flex-1 bg-transparent border rounded-md px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
            <button
              onClick={() => setItems(items.filter((_, j) => j !== i))}
              className="text-xs"
              style={{ color: "var(--muted)" }}
              title="Remove"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          onClick={() => setItems([...items, ""])}
          className="text-xs px-2 py-1 rounded border"
          style={{ borderColor: "var(--border)", color: "var(--muted)" }}
        >
          + Add
        </button>
      </div>
    </div>
  );
}

function ModeBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1 text-xs font-bold"
      style={{
        background: active ? "var(--accent)" : "transparent",
        color: active ? "var(--on-accent)" : "var(--fg)",
      }}
    >
      {children}
    </button>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-1.5 rounded-md text-sm font-bold border"
      style={{
        borderColor: active ? "var(--accent)" : "var(--border)",
        background: active ? "var(--accent)" : "transparent",
        color: active ? "var(--on-accent)" : "var(--fg)",
      }}
    >
      {children}
    </button>
  );
}

/* ─────── Core Values CRUD ─────── */

function CoreValuesCard({
  orgId, initial, readOnly,
}: {
  orgId: string;
  initial: PlanCoreValue[];
  readOnly?: boolean;
}) {
  const [values, setValues] = useState<PlanCoreValue[]>(initial);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const supabase = createClient();

  async function add() {
    const n = name.trim();
    if (!n) return;
    const { data, error } = await supabase
      .from("core_values")
      .insert({
        org_id: orgId,
        name: n,
        description: description.trim() || null,
        sort_order: values.length,
      })
      .select("id, name, description, sort_order")
      .single();
    if (!error && data) {
      setValues([...values, data as PlanCoreValue]);
      setName("");
      setDescription("");
    }
  }

  async function update(v: PlanCoreValue, patch: Partial<PlanCoreValue>) {
    setValues(values.map((x) => (x.id === v.id ? { ...x, ...patch } : x)));
    await supabase.from("core_values").update(patch).eq("id", v.id);
  }

  async function archive(id: string) {
    setValues(values.filter((v) => v.id !== id));
    await supabase
      .from("core_values")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  return (
    <Card title="Core Values">
      {values.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          No core values yet. 3 to 7 short, memorable values that describe the team's character.
        </p>
      ) : (
        <ul className="space-y-2">
          {values.map((v, i) => (
            <li key={v.id} className="flex items-start gap-3">
              <span className="font-bold mt-1.5" style={{ color: "var(--accent-secondary)" }}>{i + 1}.</span>
              {readOnly ? (
                <div className="flex-1">
                  <div className="text-sm font-bold">{v.name}</div>
                  {v.description && (
                    <div className="text-xs" style={{ color: "var(--muted)" }}>{v.description}</div>
                  )}
                </div>
              ) : (
                <div className="flex-1 grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-2">
                  <input
                    value={v.name}
                    onChange={(e) => update(v, { name: e.target.value })}
                    className="bg-transparent border rounded-md px-3 py-1.5 text-sm font-bold"
                    style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                  />
                  <input
                    value={v.description ?? ""}
                    onChange={(e) => update(v, { description: e.target.value })}
                    placeholder="What this value means in practice…"
                    className="bg-transparent border rounded-md px-3 py-1.5 text-sm"
                    style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                  />
                </div>
              )}
              {!readOnly && (
                <button
                  onClick={() => archive(v.id)}
                  className="text-xs mt-2"
                  style={{ color: "var(--muted)" }}
                  title="Remove"
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <div className="flex flex-col md:flex-row gap-2 pt-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New core value"
            className="md:w-1/3 bg-transparent border rounded-md px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="Short description (optional)"
            className="flex-1 bg-transparent border rounded-md px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--border)", color: "var(--fg)" }}
          />
          <button
            onClick={add}
            disabled={!name.trim()}
            className="px-4 py-1.5 rounded-md text-sm font-bold disabled:opacity-50"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Add
          </button>
        </div>
      )}
    </Card>
  );
}
