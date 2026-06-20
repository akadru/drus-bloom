"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import OwnerPicker from "@/components/OwnerPicker";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";

export type Stage = "lead" | "qualified" | "proposal" | "negotiation" | "won" | "lost";

export type Deal = {
  id: string;
  name: string;
  account: string | null;
  stage: Stage;
  amount: number | null;
  currency: string | null;
  owner_user_id: string | null;
  expected_close_date: string | null;
  probability: number | null;
  notes: string | null;
  sort_order: number;
  won_at: string | null;
  lost_at: string | null;
  lost_reason: string | null;
  created_at: string;
};

type Props = {
  orgId: string;
  currentUserId: string;
  members: OrgMember[];
  initialDeals: Deal[];
};

const STAGES: { key: Stage; label: string; color: string; description: string }[] = [
  { key: "lead", label: "Lead", color: "var(--muted)", description: "Identified, not yet qualified" },
  { key: "qualified", label: "Qualified", color: "var(--accent)", description: "Fit confirmed, in conversation" },
  { key: "proposal", label: "Proposal", color: "var(--accent-secondary)", description: "Quote / pitch sent" },
  { key: "negotiation", label: "Negotiation", color: "var(--warning)", description: "Terms being agreed" },
  { key: "won", label: "Won", color: "var(--success)", description: "Closed-won" },
  { key: "lost", label: "Lost", color: "var(--danger)", description: "Closed-lost" },
];

function fmtMoney(amount: number | null, currency: string | null): string {
  if (amount == null) return "—";
  const cur = currency || "USD";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${cur} ${amount.toLocaleString()}`;
  }
}

export default function PipelineClient({ orgId, currentUserId, members, initialDeals }: Props) {
  const [deals, setDeals] = useState<Deal[]>(initialDeals);
  const [creatingStage, setCreatingStage] = useState<Stage | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<Stage | null>(null);
  const supabase = createClient();

  const byStage = useMemo(() => {
    const m = new Map<Stage, Deal[]>();
    for (const s of STAGES) m.set(s.key, []);
    for (const d of deals) (m.get(d.stage) ?? []).push(d);
    for (const list of m.values()) list.sort((a, b) => a.sort_order - b.sort_order);
    return m;
  }, [deals]);

  const totals = useMemo(() => {
    const t: Record<Stage, { count: number; sum: number }> = {
      lead: { count: 0, sum: 0 },
      qualified: { count: 0, sum: 0 },
      proposal: { count: 0, sum: 0 },
      negotiation: { count: 0, sum: 0 },
      won: { count: 0, sum: 0 },
      lost: { count: 0, sum: 0 },
    };
    for (const d of deals) {
      t[d.stage].count++;
      t[d.stage].sum += d.amount ?? 0;
    }
    return t;
  }, [deals]);

  const pipelineValue = useMemo(
    () =>
      deals
        .filter((d) => d.stage !== "won" && d.stage !== "lost")
        .reduce((s, d) => s + (d.amount ?? 0), 0),
    [deals]
  );
  const wonValue = totals.won.sum;
  const lostValue = totals.lost.sum;

  /* ─── mutations ─── */

  async function createDeal(stage: Stage, name: string) {
    const t = name.trim();
    if (!t) return;
    const sibs = byStage.get(stage) ?? [];
    const { data, error } = await supabase
      .from("deals")
      .insert({
        org_id: orgId,
        name: t,
        stage,
        owner_user_id: currentUserId,
        sort_order: sibs.length,
      })
      .select("id, name, account, stage, amount, currency, owner_user_id, expected_close_date, probability, notes, sort_order, won_at, lost_at, lost_reason, created_at")
      .single();
    if (!error && data) {
      setDeals([...deals, data as Deal]);
      setCreatingStage(null);
      setExpandedId(data.id);
    }
  }

  async function updateDeal(d: Deal, patch: Partial<Deal>) {
    // Stamp won_at / lost_at when transitioning into terminal stages.
    const next: Partial<Deal> = { ...patch };
    if (patch.stage && patch.stage !== d.stage) {
      const now = new Date().toISOString();
      next.won_at = patch.stage === "won" ? now : null;
      next.lost_at = patch.stage === "lost" ? now : null;
    }
    setDeals(deals.map((x) => (x.id === d.id ? { ...x, ...next } : x)));
    await supabase.from("deals").update(next).eq("id", d.id);
  }

  function dragStart(deal: Deal) {
    setDraggingId(deal.id);
  }

  function dragEnd() {
    setDraggingId(null);
    setDragOverStage(null);
  }

  async function dropOnStage(stage: Stage) {
    if (!draggingId) return;
    const dragged = deals.find((d) => d.id === draggingId);
    if (!dragged || dragged.stage === stage) {
      dragEnd();
      return;
    }
    // Place at end of the target column.
    const siblings = byStage.get(stage) ?? [];
    const nextSort = siblings.length;
    await updateDeal(dragged, { stage, sort_order: nextSort });
    dragEnd();
  }

  async function archiveDeal(id: string) {
    setDeals(deals.filter((x) => x.id !== id));
    if (expandedId === id) setExpandedId(null);
    await supabase
      .from("deals")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  return (
    <div className="space-y-4">
      {/* Summary row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Pipeline value" value={fmtMoney(pipelineValue, "USD")} accent="blue" />
        <Stat label="Open deals" value={String(deals.filter((d) => d.stage !== "won" && d.stage !== "lost").length)} />
        <Stat label="Won (all-time)" value={fmtMoney(wonValue, "USD")} accent="success" />
        <Stat label="Lost (all-time)" value={fmtMoney(lostValue, "USD")} accent="warning" />
      </div>

      {/* Kanban */}
      <div className="overflow-x-auto -mx-4 px-4 pb-2">
        <div className="flex gap-3 min-w-max">
          {STAGES.map((s) => {
            const list = byStage.get(s.key) ?? [];
            const stageTotal = totals[s.key];
            return (
              <div
                key={s.key}
                onDragOver={(e) => {
                  if (draggingId) {
                    e.preventDefault();
                    setDragOverStage(s.key);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverStage === s.key) setDragOverStage(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dropOnStage(s.key);
                }}
                className="w-72 shrink-0 rounded-lg border p-3 space-y-2 transition-colors"
                style={{
                  borderColor: dragOverStage === s.key ? "var(--accent)" : "var(--border)",
                  background: dragOverStage === s.key ? "rgba(16,90,255,0.10)" : "var(--card)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                    <span className="text-sm font-bold">{s.label}</span>
                  </div>
                  <span className="text-xs" style={{ color: "var(--muted)" }}>
                    {stageTotal.count} · {fmtMoney(stageTotal.sum, "USD")}
                  </span>
                </div>

                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                  {list.length === 0 && (
                    <p className="text-xs italic" style={{ color: "var(--muted)" }}>
                      No deals.
                    </p>
                  )}
                  {list.map((d) => (
                    <DealCard
                      key={d.id}
                      deal={d}
                      members={members}
                      expanded={expandedId === d.id}
                      dragging={draggingId === d.id}
                      onToggle={() => setExpandedId(expandedId === d.id ? null : d.id)}
                      onUpdate={(patch) => updateDeal(d, patch)}
                      onArchive={() => archiveDeal(d.id)}
                      onDragStart={() => dragStart(d)}
                      onDragEnd={dragEnd}
                    />
                  ))}
                </div>

                {creatingStage === s.key ? (
                  <NewDealForm
                    onCancel={() => setCreatingStage(null)}
                    onCreate={(name) => createDeal(s.key, name)}
                  />
                ) : (
                  <button
                    onClick={() => setCreatingStage(s.key)}
                    className="w-full text-xs py-1.5 rounded border"
                    style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                  >
                    + Add deal
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ─────── cards ─────── */

function DealCard({
  deal, members, expanded, dragging, onToggle, onUpdate, onArchive, onDragStart, onDragEnd,
}: {
  deal: Deal;
  members: OrgMember[];
  expanded: boolean;
  dragging: boolean;
  onToggle: () => void;
  onUpdate: (patch: Partial<Deal>) => void;
  onArchive: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const owner = members.find((m) => m.user_id === deal.owner_user_id);
  const overdue = deal.expected_close_date &&
    deal.stage !== "won" && deal.stage !== "lost" &&
    deal.expected_close_date < new Date().toISOString().slice(0, 10);

  return (
    <div
      draggable={!expanded}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", deal.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className="rounded-md border p-2.5 space-y-1.5"
      style={{
        borderColor: "var(--border)",
        background: "rgba(0,0,0,0.18)",
        opacity: dragging ? 0.35 : 1,
        cursor: expanded ? "default" : "grab",
      }}
    >
      <button onClick={onToggle} className="w-full text-left">
        <div className="text-sm font-bold leading-snug">{deal.name}</div>
        {deal.account && (
          <div className="text-[11px]" style={{ color: "var(--muted)" }}>{deal.account}</div>
        )}
      </button>
      <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--muted)" }}>
        <span style={{ color: deal.amount ? "var(--fg)" : "var(--muted)" }}>
          {fmtMoney(deal.amount, deal.currency)}
        </span>
        {deal.expected_close_date && (
          <span style={{ color: overdue ? "var(--danger)" : "var(--muted)" }}>
            {deal.expected_close_date}
          </span>
        )}
      </div>
      {owner && (
        <div className="text-[10px]" style={{ color: "var(--muted)" }}>{memberLabel(owner)}</div>
      )}

      {expanded && (
        <div className="pt-2 mt-2 border-t space-y-2" style={{ borderColor: "var(--border)" }}>
          <Field label="Deal name">
            <input
              defaultValue={deal.name}
              onBlur={(e) => e.target.value !== deal.name && onUpdate({ name: e.target.value })}
              className="w-full bg-transparent border rounded px-2 py-1 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
          </Field>
          <Field label="Account">
            <input
              defaultValue={deal.account ?? ""}
              onBlur={(e) => onUpdate({ account: e.target.value.trim() || null })}
              className="w-full bg-transparent border rounded px-2 py-1 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Amount">
              <input
                type="number"
                defaultValue={deal.amount ?? ""}
                onBlur={(e) => {
                  const v = e.target.value === "" ? null : Number(e.target.value);
                  onUpdate({ amount: v });
                }}
                className="w-full bg-transparent border rounded px-2 py-1 text-xs"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
            </Field>
            <Field label="Currency">
              <input
                defaultValue={deal.currency ?? "USD"}
                onBlur={(e) => onUpdate({ currency: e.target.value.trim().toUpperCase() || null })}
                className="w-full bg-transparent border rounded px-2 py-1 text-xs uppercase"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Expected close">
              <input
                type="date"
                defaultValue={deal.expected_close_date ?? ""}
                onBlur={(e) => onUpdate({ expected_close_date: e.target.value || null })}
                className="w-full bg-transparent border rounded px-2 py-1 text-xs"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
            </Field>
            <Field label="Probability %">
              <input
                type="number"
                min={0}
                max={100}
                defaultValue={deal.probability ?? ""}
                onBlur={(e) => {
                  const v = e.target.value === "" ? null : Math.max(0, Math.min(100, Number(e.target.value)));
                  onUpdate({ probability: v });
                }}
                className="w-full bg-transparent border rounded px-2 py-1 text-xs"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
            </Field>
          </div>
          <Field label="Owner">
            <OwnerPicker
              members={members}
              value={deal.owner_user_id}
              onChange={(uid) => onUpdate({ owner_user_id: uid })}
              className="bg-transparent border rounded px-2 py-1 text-xs"
            />
          </Field>
          <Field label="Stage">
            <select
              value={deal.stage}
              onChange={(e) => onUpdate({ stage: e.target.value as Stage })}
              className="w-full bg-transparent border rounded px-2 py-1 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
            >
              {STAGES.map((s) => (
                <option key={s.key} value={s.key} className="bg-black">{s.label}</option>
              ))}
            </select>
          </Field>
          {deal.stage === "lost" && (
            <Field label="Lost reason">
              <input
                defaultValue={deal.lost_reason ?? ""}
                onBlur={(e) => onUpdate({ lost_reason: e.target.value.trim() || null })}
                placeholder="Why did this slip?"
                className="w-full bg-transparent border rounded px-2 py-1 text-xs"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
            </Field>
          )}
          <Field label="Notes">
            <textarea
              defaultValue={deal.notes ?? ""}
              onBlur={(e) => onUpdate({ notes: e.target.value.trim() || null })}
              rows={3}
              className="w-full bg-transparent border rounded px-2 py-1 text-xs leading-relaxed"
              style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              placeholder="Last touch, blockers, next step…"
            />
          </Field>
          <div className="flex justify-end">
            <button
              onClick={onArchive}
              className="text-xs px-2 py-1 rounded border"
              style={{ borderColor: "var(--border)", color: "var(--danger)" }}
            >
              Archive deal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NewDealForm({
  onCancel, onCreate,
}: {
  onCancel: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <div className="space-y-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && name.trim()) onCreate(name);
          if (e.key === "Escape") onCancel();
        }}
        placeholder="New deal name…"
        autoFocus
        className="w-full bg-transparent border rounded px-2 py-1 text-xs"
        style={{ borderColor: "var(--accent)", color: "var(--fg)" }}
      />
      <div className="flex gap-1">
        <button
          onClick={() => name.trim() && onCreate(name)}
          disabled={!name.trim()}
          className="flex-1 text-xs py-1 rounded font-bold disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          Add
        </button>
        <button
          onClick={onCancel}
          className="px-2 text-xs rounded border"
          style={{ borderColor: "var(--border)", color: "var(--muted)" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ─────── primitives ─────── */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <div className="text-[9px] uppercase tracking-wider font-bold" style={{ color: "var(--accent-secondary)" }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function Stat({
  label, value, accent,
}: {
  label: string;
  value: string;
  accent?: "blue" | "success" | "warning";
}) {
  const color = accent === "blue" ? "var(--accent)" : accent === "success" ? "var(--success)" : accent === "warning" ? "var(--warning)" : "var(--fg)";
  return (
    <div
      className="rounded-lg border p-4"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>{label}</div>
      <div className="text-2xl font-bold mt-1 tabular-nums" style={{ color }}>{value}</div>
    </div>
  );
}
