"use client";

import type { OrgMember } from "@/lib/orgMembers";
import { memberLabel } from "@/lib/orgMembers";

type Props = {
  members: OrgMember[];
  value: string | null;
  onChange: (userId: string | null) => void;
  className?: string;
  allowUnassigned?: boolean;
};

export default function OwnerPicker({ members, value, onChange, className, allowUnassigned = true }: Props) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      className={
        className ??
        "bg-transparent border rounded-md px-2 py-1 text-xs"
      }
      style={{ borderColor: "var(--border)", color: "var(--fg)" }}
    >
      {allowUnassigned && <option value="" className="bg-black">Unassigned</option>}
      {members.map((m) => (
        <option key={m.user_id} value={m.user_id} className="bg-black">
          {memberLabel(m)}
        </option>
      ))}
    </select>
  );
}
