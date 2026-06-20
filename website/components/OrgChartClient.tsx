"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import OwnerPicker from "@/components/OwnerPicker";
import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";

export type Seat = {
  id: string;
  parent_seat_id: string | null;
  title: string;
  occupant_user_id: string | null;
  sort_order: number;
};

export type SeatAccountability = {
  id: string;
  seat_id: string;
  text: string;
  sort_order: number;
};

type Props = {
  orgId: string;
  members: OrgMember[];
  initialSeats: Seat[];
  initialAccountabilities: SeatAccountability[];
};

export default function OrgChartClient({ orgId, members, initialSeats, initialAccountabilities }: Props) {
  const [seats, setSeats] = useState<Seat[]>(initialSeats);
  const [accs, setAccs] = useState<SeatAccountability[]>(initialAccountabilities);
  const supabase = createClient();

  // Group by parent for the tree render.
  const childrenOf = useMemo(() => {
    const m = new Map<string | null, Seat[]>();
    for (const s of seats) {
      const key = s.parent_seat_id;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(s);
    }
    for (const list of m.values()) list.sort((a, b) => a.sort_order - b.sort_order);
    return m;
  }, [seats]);

  const accsBySeat = useMemo(() => {
    const m = new Map<string, SeatAccountability[]>();
    for (const a of accs) {
      if (!m.has(a.seat_id)) m.set(a.seat_id, []);
      m.get(a.seat_id)!.push(a);
    }
    for (const list of m.values()) list.sort((a, b) => a.sort_order - b.sort_order);
    return m;
  }, [accs]);

  const roots = childrenOf.get(null) ?? [];

  async function addSeat(parentId: string | null) {
    const siblings = childrenOf.get(parentId) ?? [];
    const { data, error } = await supabase
      .from("seats")
      .insert({
        org_id: orgId,
        parent_seat_id: parentId,
        title: "New seat",
        sort_order: siblings.length,
      })
      .select("id, parent_seat_id, title, occupant_user_id, sort_order")
      .single();
    if (!error && data) setSeats([...seats, data as Seat]);
  }

  async function updateSeat(seat: Seat, patch: Partial<Seat>) {
    setSeats(seats.map((s) => (s.id === seat.id ? { ...s, ...patch } : s)));
    await supabase.from("seats").update(patch).eq("id", seat.id);
  }

  async function archiveSeat(id: string) {
    setSeats(seats.filter((s) => s.id !== id && s.parent_seat_id !== id));
    await supabase
      .from("seats")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  async function addAccountability(seatId: string, text: string) {
    const t = text.trim();
    if (!t) return;
    const siblings = accsBySeat.get(seatId) ?? [];
    const { data, error } = await supabase
      .from("seat_accountabilities")
      .insert({ org_id: orgId, seat_id: seatId, text: t, sort_order: siblings.length })
      .select("id, seat_id, text, sort_order")
      .single();
    if (!error && data) setAccs([...accs, data as SeatAccountability]);
  }

  async function updateAccountability(a: SeatAccountability, text: string) {
    setAccs(accs.map((x) => (x.id === a.id ? { ...x, text } : x)));
    await supabase.from("seat_accountabilities").update({ text }).eq("id", a.id);
  }

  async function archiveAccountability(id: string) {
    setAccs(accs.filter((x) => x.id !== id));
    await supabase
      .from("seat_accountabilities")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  return (
    <div className="space-y-4">
      {roots.length === 0 ? (
        <div
          className="rounded-md border p-6 text-center space-y-3"
          style={{ borderColor: "var(--border)", background: "var(--card)" }}
        >
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            No seats yet. Start with a top-level position.
          </p>
          <button
            onClick={() => addSeat(null)}
            className="px-4 py-2 rounded-md text-sm font-bold"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            + Add top-level seat
          </button>
        </div>
      ) : (
        <>
          {roots.map((seat) => (
            <SeatNode
              key={seat.id}
              seat={seat}
              members={members}
              childrenOf={childrenOf}
              accsBySeat={accsBySeat}
              onAddChild={addSeat}
              onUpdate={updateSeat}
              onArchive={archiveSeat}
              onAddAccountability={addAccountability}
              onUpdateAccountability={updateAccountability}
              onArchiveAccountability={archiveAccountability}
              depth={0}
            />
          ))}
          <button
            onClick={() => addSeat(null)}
            className="px-3 py-1.5 rounded text-xs font-bold border"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
          >
            + Add top-level seat
          </button>
        </>
      )}
    </div>
  );
}

function SeatNode({
  seat, members, childrenOf, accsBySeat,
  onAddChild, onUpdate, onArchive,
  onAddAccountability, onUpdateAccountability, onArchiveAccountability,
  depth,
}: {
  seat: Seat;
  members: OrgMember[];
  childrenOf: Map<string | null, Seat[]>;
  accsBySeat: Map<string, SeatAccountability[]>;
  onAddChild: (parentId: string | null) => void;
  onUpdate: (s: Seat, patch: Partial<Seat>) => void;
  onArchive: (id: string) => void;
  onAddAccountability: (seatId: string, text: string) => void;
  onUpdateAccountability: (a: SeatAccountability, text: string) => void;
  onArchiveAccountability: (id: string) => void;
  depth: number;
}) {
  const children = childrenOf.get(seat.id) ?? [];
  const accountabilities = accsBySeat.get(seat.id) ?? [];
  const occupant = members.find((m) => m.user_id === seat.occupant_user_id);
  const [accDraft, setAccDraft] = useState("");
  const [collapsed, setCollapsed] = useState(false);

  const accentForDepth = depth === 0 ? "var(--accent)" : "var(--accent-secondary)";

  return (
    <div className="space-y-3" style={{ marginLeft: depth === 0 ? 0 : 24 }}>
      <div
        className="rounded-lg border-l-4 border-t border-r border-b p-4 space-y-3"
        style={{
          borderLeftColor: accentForDepth,
          borderTopColor: "var(--border)",
          borderRightColor: "var(--border)",
          borderBottomColor: "var(--border)",
          background: "var(--card)",
        }}
      >
        <div className="flex items-start gap-3">
          {children.length > 0 && (
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="text-xs leading-none mt-1.5"
              style={{ color: "var(--muted)" }}
              title={collapsed ? "Expand" : "Collapse"}
            >
              {collapsed ? "▶" : "▼"}
            </button>
          )}
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={seat.title}
                onChange={(e) => onUpdate(seat, { title: e.target.value })}
                className="flex-1 min-w-[200px] bg-transparent text-lg font-bold border-b py-1"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
              <OwnerPicker
                members={members}
                value={seat.occupant_user_id}
                onChange={(uid) => onUpdate(seat, { occupant_user_id: uid })}
              />
              <button
                onClick={() => onArchive(seat.id)}
                className="text-xs px-2 py-1 rounded border"
                style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                title="Archive seat (and its children)"
              >
                ✕
              </button>
            </div>
            {occupant && (
              <div className="text-xs" style={{ color: "var(--muted)" }}>
                Occupied by <span style={{ color: "var(--fg)" }}>{memberLabel(occupant)}</span>
              </div>
            )}
            {!occupant && (
              <div className="text-xs" style={{ color: "var(--warning)" }}>
                Open seat
              </div>
            )}

            <div className="space-y-1 pt-1">
              <div className="section-label">Accountabilities</div>
              {accountabilities.length === 0 && (
                <div className="text-xs" style={{ color: "var(--muted)" }}>
                  No accountabilities yet.
                </div>
              )}
              {accountabilities.map((a) => (
                <div key={a.id} className="flex items-center gap-2">
                  <span style={{ color: "var(--muted)" }}>·</span>
                  <input
                    value={a.text}
                    onChange={(e) => onUpdateAccountability(a, e.target.value)}
                    className="flex-1 bg-transparent text-sm border-b border-transparent hover:border-[var(--border)] py-1 focus:border-[var(--accent-secondary)]"
                    style={{ color: "var(--fg)" }}
                  />
                  <button
                    onClick={() => onArchiveAccountability(a.id)}
                    className="text-xs"
                    style={{ color: "var(--muted)" }}
                    title="Remove"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <div className="flex gap-2 pt-1">
                <input
                  value={accDraft}
                  onChange={(e) => setAccDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && accDraft.trim()) {
                      onAddAccountability(seat.id, accDraft);
                      setAccDraft("");
                    }
                  }}
                  placeholder="Add an accountability…"
                  className="flex-1 bg-transparent border rounded-md px-3 py-1.5 text-xs"
                  style={{ borderColor: "var(--border)", color: "var(--fg)" }}
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                onClick={() => onAddChild(seat.id)}
                className="text-xs px-2 py-1 rounded border"
                style={{ borderColor: "var(--border)", color: "var(--muted)" }}
              >
                + Add reporting seat
              </button>
            </div>
          </div>
        </div>
      </div>

      {!collapsed && children.length > 0 && (
        <div className="space-y-3">
          {children.map((c) => (
            <SeatNode
              key={c.id}
              seat={c}
              members={members}
              childrenOf={childrenOf}
              accsBySeat={accsBySeat}
              onAddChild={onAddChild}
              onUpdate={onUpdate}
              onArchive={onArchive}
              onAddAccountability={onAddAccountability}
              onUpdateAccountability={onUpdateAccountability}
              onArchiveAccountability={onArchiveAccountability}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
