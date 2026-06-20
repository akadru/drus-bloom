"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Org = { id: string; name: string; created_at: string };
export type Membership = {
  id: string;
  user_id: string;
  role: "admin" | "member";
  created_at: string;
  email: string | null;
  display_name: string | null;
};
export type Invite = {
  id: string;
  email: string;
  role: "admin" | "member";
  token: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  invited_by: string | null;
};

type Props = {
  currentUserId: string;
  isAdmin: boolean;
  origin: string;
  org: Org;
  memberships: Membership[];
  invites: Invite[];
};

export default function SettingsClient({
  currentUserId, isAdmin, origin, org, memberships, invites,
}: Props) {
  const [orgName, setOrgName] = useState(org.name);
  const [orgSavedAt, setOrgSavedAt] = useState<Date | null>(null);
  const [members, setMembers] = useState<Membership[]>(memberships);
  const [pendingInvites, setPendingInvites] = useState<Invite[]>(invites);
  const supabase = createClient();

  async function renameOrg() {
    const next = orgName.trim();
    if (!next || next === org.name) return;
    const { error } = await supabase
      .from("organizations")
      .update({ name: next })
      .eq("id", org.id);
    if (!error) setOrgSavedAt(new Date());
  }

  async function changeRole(m: Membership, role: Membership["role"]) {
    setMembers(members.map((x) => (x.id === m.id ? { ...x, role } : x)));
    await supabase.from("memberships").update({ role }).eq("id", m.id);
  }

  async function removeMember(m: Membership) {
    if (m.user_id === currentUserId) return;
    setMembers(members.filter((x) => x.id !== m.id));
    await supabase
      .from("memberships")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", m.id);
  }

  async function createInvite(email: string, role: Invite["role"]) {
    const e = email.trim().toLowerCase();
    if (!e) return;
    const { data, error } = await supabase
      .from("invites")
      .insert({
        org_id: org.id,
        email: e,
        role,
        invited_by: currentUserId,
      })
      .select("id, email, role, token, expires_at, accepted_at, created_at, invited_by")
      .single();
    if (!error && data) setPendingInvites([data as Invite, ...pendingInvites]);
  }

  async function revokeInvite(id: string) {
    setPendingInvites(pendingInvites.filter((i) => i.id !== id));
    await supabase
      .from("invites")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
  }

  async function createWorkspace(name: string) {
    const n = name.trim();
    if (!n) return null;
    const { data: newOrgId, error } = await supabase.rpc("create_org", { org_name: n });
    if (error || !newOrgId) return null;
    // Switch to the new workspace and reload so all server data refetches under the new org.
    await fetch("/api/active-org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId: newOrgId }),
    });
    window.location.assign("/home");
    return newOrgId as string;
  }

  return (
    <div className="space-y-6">
      <NewWorkspaceCard onCreate={createWorkspace} />

      <Card title="Organization">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2 items-end">
          <FieldRow label="Org name">
            {isAdmin ? (
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                onBlur={renameOrg}
                onKeyDown={(e) => e.key === "Enter" && renameOrg()}
                className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              />
            ) : (
              <div className="text-sm py-2">{org.name}</div>
            )}
          </FieldRow>
          {orgSavedAt && (
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              Saved {orgSavedAt.toLocaleTimeString()}
            </span>
          )}
        </div>
        <div className="text-xs" style={{ color: "var(--muted)" }}>
          Created {new Date(org.created_at).toLocaleDateString()} · {members.length} active member{members.length === 1 ? "" : "s"}
        </div>
      </Card>

      <Card title="Members">
        {members.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--muted)" }}>No active members.</p>
        ) : (
          <ul className="space-y-2">
            {members.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                isSelf={m.user_id === currentUserId}
                isAdmin={isAdmin}
                onChangeRole={(role) => changeRole(m, role)}
                onRemove={() => removeMember(m)}
              />
            ))}
          </ul>
        )}
      </Card>

      {isAdmin && (
        <Card title="Invites">
          <NewInviteForm onCreate={createInvite} />
          {pendingInvites.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--muted)" }}>No pending invites.</p>
          ) : (
            <ul className="space-y-2">
              {pendingInvites.map((i) => (
                <InviteRow
                  key={i.id}
                  invite={i}
                  link={`${origin}/invite/${i.token}`}
                  onRevoke={() => revokeInvite(i.id)}
                />
              ))}
            </ul>
          )}
        </Card>
      )}

      {!isAdmin && (
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          Member-management actions are only available to admins.
        </p>
      )}
    </div>
  );
}

/* ─────── subcomponents ─────── */

function NewWorkspaceCard({ onCreate }: { onCreate: (name: string) => Promise<string | null> }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    setBusy(true);
    await onCreate(name);
    setBusy(false);
  }

  if (!open) {
    return (
      <div
        className="rounded-lg border p-4 flex items-center justify-between"
        style={{ borderColor: "var(--border)", background: "var(--card)" }}
      >
        <div>
          <div className="section-label">Workspaces</div>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Spin up a separate workspace for a different business or context.
          </p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="px-3 py-1.5 rounded-md text-xs font-bold"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          + New workspace
        </button>
      </div>
    );
  }

  return (
    <section
      className="rounded-lg border p-5 space-y-3"
      style={{ borderColor: "var(--accent)", background: "var(--card)" }}
    >
      <div className="section-label">New workspace</div>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder="Workspace name (e.g. Xood, Skylight, Personal)"
        className="w-full bg-transparent border rounded-md px-3 py-2 text-sm"
        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
      />
      <p className="text-xs" style={{ color: "var(--muted)" }}>
        You&apos;ll be the admin. You can switch between workspaces from the menu.
      </p>
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={busy || !name.trim()}
          className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          {busy ? "Creating…" : "Create workspace"}
        </button>
        <button
          onClick={() => { setOpen(false); setName(""); }}
          className="px-4 py-2 rounded-md text-sm border"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          Cancel
        </button>
      </div>
    </section>
  );
}


function MemberRow({
  member, isSelf, isAdmin, onChangeRole, onRemove,
}: {
  member: Membership;
  isSelf: boolean;
  isAdmin: boolean;
  onChangeRole: (role: Membership["role"]) => void;
  onRemove: () => void;
}) {
  return (
    <li
      className="flex items-center gap-3 p-3 rounded border"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex-1">
        <div className="font-bold text-sm">
          {member.display_name || member.email || member.user_id.slice(0, 8)}
          {isSelf && <span className="ml-2 text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>You</span>}
        </div>
        {member.email && member.display_name && (
          <div className="text-xs" style={{ color: "var(--muted)" }}>{member.email}</div>
        )}
      </div>
      {isAdmin ? (
        <select
          value={member.role}
          onChange={(e) => onChangeRole(e.target.value as Membership["role"])}
          disabled={isSelf}
          className="bg-transparent border rounded-md px-2 py-1 text-xs disabled:opacity-50"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          <option value="member" className="bg-black">Member</option>
          <option value="admin" className="bg-black">Admin</option>
        </select>
      ) : (
        <span
          className="text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded"
          style={{
            background: member.role === "admin" ? "var(--accent-secondary)" : "var(--border)",
            color: member.role === "admin" ? "var(--on-accent)" : "var(--muted)",
          }}
        >
          {member.role}
        </span>
      )}
      {isAdmin && !isSelf && (
        <button
          onClick={onRemove}
          className="text-xs px-2 py-1 rounded border"
          style={{ borderColor: "var(--border)", color: "var(--danger)" }}
          title="Remove from org"
        >
          Remove
        </button>
      )}
    </li>
  );
}

function NewInviteForm({ onCreate }: { onCreate: (email: string, role: Invite["role"]) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Invite["role"]>("member");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim()) return;
    setBusy(true);
    await onCreate(email, role);
    setBusy(false);
    setEmail("");
  }

  return (
    <div className="flex flex-wrap gap-2 pb-3 mb-3 border-b" style={{ borderColor: "var(--border)" }}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder="teammate@example.com"
        className="flex-1 min-w-[220px] bg-transparent border rounded-md px-3 py-2 text-sm"
        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
      />
      <select
        value={role}
        onChange={(e) => setRole(e.target.value as Invite["role"])}
        className="bg-transparent border rounded-md px-2 py-2 text-sm"
        style={{ borderColor: "var(--border)", color: "var(--fg)" }}
      >
        <option value="member" className="bg-black">Member</option>
        <option value="admin" className="bg-black">Admin</option>
      </select>
      <button
        onClick={submit}
        disabled={busy || !email.trim()}
        className="px-4 py-2 rounded-md text-sm font-bold disabled:opacity-50"
        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
      >
        Create invite
      </button>
    </div>
  );
}

function InviteRow({
  invite, link, onRevoke,
}: {
  invite: Invite;
  link: string;
  onRevoke: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const expired = new Date(invite.expires_at) < new Date();

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <li
      className="rounded border p-3 space-y-2"
      style={{ borderColor: "var(--border)", background: "var(--card)" }}
    >
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="text-sm font-bold">{invite.email}</div>
          <div className="text-xs" style={{ color: "var(--muted)" }}>
            {invite.role} · {expired ? "Expired" : `Expires ${new Date(invite.expires_at).toLocaleDateString()}`}
          </div>
        </div>
        <button
          onClick={copy}
          className="text-xs px-3 py-1 rounded border"
          style={{ borderColor: "var(--border)", color: "var(--fg)" }}
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
        <button
          onClick={onRevoke}
          className="text-xs px-3 py-1 rounded border"
          style={{ borderColor: "var(--border)", color: "var(--danger)" }}
        >
          Revoke
        </button>
      </div>
      <div className="text-[11px] font-mono break-all" style={{ color: "var(--muted)" }}>
        {link}
      </div>
    </li>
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
