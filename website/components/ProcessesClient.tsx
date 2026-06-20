"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import OwnerPicker from "@/components/OwnerPicker";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";

export type Process = {
  id: string;
  name: string;
  description: string | null;
  owner_user_id: string | null;
  sort_order: number;
  updated_at: string;
};

export type ProcessStep = {
  id: string;
  process_id: string;
  title: string;
  body: string | null;
  position: number;
};

type Props = {
  orgId: string;
  currentUserId: string;
  members: OrgMember[];
  initialProcesses: Process[];
  initialSteps: ProcessStep[];
};

export default function ProcessesClient({
  orgId, currentUserId, members, initialProcesses, initialSteps,
}: Props) {
  const [processes, setProcesses] = useState<Process[]>(initialProcesses);
  const [steps, setSteps] = useState<ProcessStep[]>(initialSteps);
  const [selectedId, setSelectedId] = useState<string | null>(initialProcesses[0]?.id ?? null);
  const supabase = createClient();

  const stepsByProcess = useMemo(() => {
    const m = new Map<string, ProcessStep[]>();
    for (const s of steps) {
      if (!m.has(s.process_id)) m.set(s.process_id, []);
      m.get(s.process_id)!.push(s);
    }
    for (const list of m.values()) list.sort((a, b) => a.position - b.position);
    return m;
  }, [steps]);

  const selected = processes.find((p) => p.id === selectedId) ?? null;
  const selectedSteps = selected ? stepsByProcess.get(selected.id) ?? [] : [];

  /* ─── process mutations ─── */

  async function createProcess() {
    const { data, error } = await supabase
      .from("processes")
      .insert({
        org_id: orgId,
        name: "Untitled process",
        owner_user_id: currentUserId,
        sort_order: processes.length,
      })
      .select("id, name, description, owner_user_id, sort_order, updated_at")
      .single();
    if (!error && data) {
      setProcesses([...processes, data as Process]);
      setSelectedId(data.id);
    }
  }

  async function updateProcess(p: Process, patch: Partial<Process>) {
    setProcesses(processes.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    await supabase.from("processes").update(patch).eq("id", p.id);
  }

  async function archiveProcess(id: string) {
    setProcesses(processes.filter((p) => p.id !== id));
    setSteps(steps.filter((s) => s.process_id !== id));
    if (selectedId === id) setSelectedId(null);
    await supabase
      .from("processes")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  /* ─── step mutations ─── */

  async function addStep(processId: string) {
    const siblings = stepsByProcess.get(processId) ?? [];
    const { data, error } = await supabase
      .from("process_steps")
      .insert({
        org_id: orgId,
        process_id: processId,
        title: "New step",
        position: siblings.length,
      })
      .select("id, process_id, title, body, position")
      .single();
    if (!error && data) setSteps([...steps, data as ProcessStep]);
  }

  async function updateStep(s: ProcessStep, patch: Partial<ProcessStep>) {
    setSteps(steps.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    await supabase.from("process_steps").update(patch).eq("id", s.id);
  }

  async function archiveStep(id: string) {
    setSteps(steps.filter((s) => s.id !== id));
    await supabase
      .from("process_steps")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  async function moveStep(s: ProcessStep, delta: number) {
    const list = (stepsByProcess.get(s.process_id) ?? []).slice();
    const i = list.findIndex((x) => x.id === s.id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    // Renumber affected pair only.
    const renumbered = list.map((x, idx) => ({ ...x, position: idx }));
    setSteps(steps.map((x) => renumbered.find((r) => r.id === x.id) ?? x));
    await Promise.all([
      supabase.from("process_steps").update({ position: renumbered[i].position }).eq("id", renumbered[i].id),
      supabase.from("process_steps").update({ position: renumbered[j].position }).eq("id", renumbered[j].id),
    ]);
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 items-start">
      <ProcessList
        processes={processes}
        members={members}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onCreate={createProcess}
        stepCount={(id) => (stepsByProcess.get(id)?.length ?? 0)}
      />
      <div>
        {selected ? (
          <ProcessDetail
            process={selected}
            steps={selectedSteps}
            members={members}
            onUpdate={(patch) => updateProcess(selected, patch)}
            onArchive={() => archiveProcess(selected.id)}
            onAddStep={() => addStep(selected.id)}
            onUpdateStep={updateStep}
            onArchiveStep={archiveStep}
            onMoveStep={moveStep}
          />
        ) : (
          <div
            className="rounded-lg border p-8 text-center"
            style={{ borderColor: "var(--border)", background: "var(--card)" }}
          >
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              {processes.length === 0
                ? "No processes yet. Start by documenting one."
                : "Select a process from the list to view its steps."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ProcessList({
  processes, members, selectedId, onSelect, onCreate, stepCount,
}: {
  processes: Process[];
  members: OrgMember[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  stepCount: (id: string) => number;
}) {
  return (
    <aside
      className="rounded-lg border p-3 space-y-2 sticky top-20"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex items-center justify-between">
        <div className="section-label">Processes ({processes.length})</div>
        <button
          onClick={onCreate}
          className="text-xs px-2 py-1 rounded font-bold"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          + New
        </button>
      </div>
      {processes.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          Click + New to start.
        </p>
      ) : (
        <ul className="space-y-1">
          {processes.map((p) => {
            const owner = members.find((m) => m.user_id === p.owner_user_id);
            const isSelected = selectedId === p.id;
            return (
              <li key={p.id}>
                <button
                  onClick={() => onSelect(p.id)}
                  className="w-full text-left px-2 py-2 rounded transition-colors"
                  style={{
                    background: isSelected ? "var(--accent-secondary)" : "transparent",
                    color: isSelected ? "var(--on-accent)" : "var(--fg)",
                  }}
                >
                  <div className="text-sm font-bold truncate">{p.name}</div>
                  <div className="text-[10px]" style={{ color: isSelected ? "rgba(255,255,255,0.7)" : "var(--muted)" }}>
                    {stepCount(p.id)} step{stepCount(p.id) === 1 ? "" : "s"}{owner ? ` · ${memberLabel(owner)}` : ""}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

function ProcessDetail({
  process, steps, members,
  onUpdate, onArchive,
  onAddStep, onUpdateStep, onArchiveStep, onMoveStep,
}: {
  process: Process;
  steps: ProcessStep[];
  members: OrgMember[];
  onUpdate: (patch: Partial<Process>) => void;
  onArchive: () => void;
  onAddStep: () => void;
  onUpdateStep: (s: ProcessStep, patch: Partial<ProcessStep>) => void;
  onArchiveStep: (id: string) => void;
  onMoveStep: (s: ProcessStep, delta: number) => void;
}) {
  // Local state for debounced name/description/step edits to avoid network round-trips per keystroke.
  return (
    <section className="space-y-4">
      <header
        className="rounded-lg border p-5 space-y-3"
        style={{ borderColor: "var(--border)", background: "var(--card)" }}
      >
        <DebouncedInput
          value={process.name}
          onChange={(v) => onUpdate({ name: v })}
          className="w-full bg-transparent border-b text-2xl font-bold py-1 focus:outline-none focus:border-[var(--accent-secondary)]"
          style={{ borderColor: "transparent" }}
          placeholder="Process name"
        />
        <DebouncedTextarea
          value={process.description ?? ""}
          onChange={(v) => onUpdate({ description: v })}
          rows={2}
          className="w-full bg-transparent text-sm leading-relaxed focus:outline-none"
          style={{ color: "var(--muted)" }}
          placeholder="Short description: what this process is for, when it runs, who triggers it…"
        />
        <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
            <span>Owner</span>
            <OwnerPicker
              members={members}
              value={process.owner_user_id}
              onChange={(uid) => onUpdate({ owner_user_id: uid })}
            />
            <span className="ml-2">· Updated {new Date(process.updated_at).toLocaleDateString()}</span>
          </div>
          <button
            onClick={onArchive}
            className="text-xs px-2 py-1 rounded border"
            style={{ borderColor: "var(--border)", color: "var(--danger)" }}
            title="Archive this process"
          >
            Archive
          </button>
        </div>
      </header>

      <div className="space-y-3">
        {steps.length === 0 ? (
          <div
            className="rounded-lg border p-8 text-center"
            style={{ borderColor: "var(--border)", background: "var(--card)" }}
          >
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              No steps yet. Add the first one.
            </p>
          </div>
        ) : (
          steps.map((s, i) => (
            <StepRow
              key={s.id}
              step={s}
              index={i}
              total={steps.length}
              onUpdate={(patch) => onUpdateStep(s, patch)}
              onArchive={() => onArchiveStep(s.id)}
              onMoveUp={() => onMoveStep(s, -1)}
              onMoveDown={() => onMoveStep(s, 1)}
            />
          ))
        )}

        <button
          onClick={onAddStep}
          className="w-full px-3 py-2 rounded-md text-sm font-bold border"
          style={{ borderColor: "var(--accent)", color: "var(--accent)", background: "transparent" }}
        >
          + Add step
        </button>
      </div>
    </section>
  );
}

function StepRow({
  step, index, total,
  onUpdate, onArchive, onMoveUp, onMoveDown,
}: {
  step: ProcessStep;
  index: number;
  total: number;
  onUpdate: (patch: Partial<ProcessStep>) => void;
  onArchive: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  return (
    <section
      className="rounded-lg border p-4 space-y-2"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-md flex items-center justify-center text-sm font-bold shrink-0"
          style={{ background: "var(--accent-secondary)", color: "var(--on-accent)" }}
        >
          {index + 1}
        </div>
        <DebouncedInput
          value={step.title}
          onChange={(v) => onUpdate({ title: v })}
          className="flex-1 bg-transparent border-b text-base font-bold py-1 focus:outline-none focus:border-[var(--accent-secondary)]"
          style={{ borderColor: "transparent" }}
          placeholder="Step title"
        />
        <div className="flex items-center gap-1">
          <button
            onClick={onMoveUp}
            disabled={index === 0}
            className="text-xs w-6 h-6 rounded border disabled:opacity-30"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            title="Move up"
          >
            ▲
          </button>
          <button
            onClick={onMoveDown}
            disabled={index === total - 1}
            className="text-xs w-6 h-6 rounded border disabled:opacity-30"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            title="Move down"
          >
            ▼
          </button>
          <button
            onClick={onArchive}
            className="text-xs w-6 h-6 rounded border"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            title="Remove step"
          >
            ✕
          </button>
        </div>
      </div>
      <DebouncedTextarea
        value={step.body ?? ""}
        onChange={(v) => onUpdate({ body: v })}
        rows={3}
        className="w-full bg-transparent text-sm leading-relaxed pl-11 focus:outline-none"
        style={{ color: "var(--fg)" }}
        placeholder="Step body: actions, inputs, outputs, who's responsible…"
      />
    </section>
  );
}

/* ─────── debounced inputs ─────── */

function DebouncedInput({
  value, onChange, ...rest
}: {
  value: string;
  onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [local, setLocal] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  return (
    <input
      {...rest}
      value={local}
      onChange={(e) => {
        const v = e.target.value;
        setLocal(v);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(v), 500);
      }}
      onBlur={() => {
        if (timer.current) clearTimeout(timer.current);
        if (local !== value) onChange(local);
      }}
    />
  );
}

function DebouncedTextarea({
  value, onChange, ...rest
}: {
  value: string;
  onChange: (v: string) => void;
} & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const [local, setLocal] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  return (
    <textarea
      {...rest}
      value={local}
      onChange={(e) => {
        const v = e.target.value;
        setLocal(v);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(v), 500);
      }}
      onBlur={() => {
        if (timer.current) clearTimeout(timer.current);
        if (local !== value) onChange(local);
      }}
    />
  );
}
