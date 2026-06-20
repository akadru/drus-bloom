"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Item = { href: string; label: string };
type Group = { num?: number; title: string; items: Item[] };

const groups: Group[] = [
  { title: "Home", items: [{ href: "/home", label: "Home" }] },
  {
    num: 1,
    title: "Growth Plan",
    items: [
      { href: "/plan", label: "The Plan" },
      { href: "/priorities", label: "Quarterly Priorities" },
    ],
  },
  {
    num: 2,
    title: "People",
    items: [
      { href: "/org-chart", label: "Org Chart" },
      { href: "/reviews", label: "Quarterly 1:1" },
      { href: "/rprs", label: "Right Person Right Seat" },
    ],
  },
  {
    num: 3,
    title: "Meetings",
    items: [
      { href: "/meetings/bloom-weekly", label: "Bloom Weekly" },
      { href: "/meetings/bloom-quarterly", label: "Bloom Quarterly" },
      { href: "/meetings/bloom-annual", label: "Bloom Annual" },
      { href: "/meetings/one-on-ones", label: "1-on-1s" },
    ],
  },
  {
    num: 4,
    title: "Finance & Data",
    items: [{ href: "/scorecard", label: "Scorecard" }],
  },
  {
    num: 5,
    title: "Process",
    items: [{ href: "/processes", label: "Process Library" }],
  },
  {
    num: 6,
    title: "Sales & Marketing",
    items: [{ href: "/pipeline", label: "Pipeline" }],
  },
  {
    num: 7,
    title: "Technology",
    items: [{ href: "/integrations", label: "Integrations" }],
  },
  {
    num: 8,
    title: "Elevate Relationships",
    items: [{ href: "/team-health", label: "Team Health Pulse" }],
  },
  {
    title: "Workspace",
    items: [
      { href: "/todos", label: "To-Dos" },
      { href: "/oo", label: "O&O" },
      { href: "/headlines", label: "Headlines" },
      { href: "/documents", label: "Documents" },
      { href: "/settings", label: "Settings" },
    ],
  },
];

type Workspace = { id: string; name: string };

export default function Nav({
  email,
  workspaces = [],
  activeOrgId,
}: {
  email?: string;
  workspaces?: Workspace[];
  activeOrgId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const active = workspaces.find((w) => w.id === activeOrgId);

  async function switchWorkspace(orgId: string) {
    if (orgId === activeOrgId) return;
    await fetch("/api/active-org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orgId }),
    });
    window.location.assign("/home");
  }

  // Close overlay on route change.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close on Escape; lock body scroll while open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) {
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Fixed trigger, always visible */}
      <div
        className="fixed top-4 left-4 z-40 flex items-center gap-3"
      >
        <button
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="flex items-center justify-center w-10 h-10 rounded-md"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
            <rect x="2" y="3" width="14" height="2" rx="1" fill="currentColor" />
            <rect x="2" y="8" width="14" height="2" rx="1" fill="currentColor" />
            <rect x="2" y="13" width="14" height="2" rx="1" fill="currentColor" />
          </svg>
        </button>
        <Link href="/home" className="text-sm font-bold" style={{ color: "var(--fg)" }}>
          Blooming OS
        </Link>
        {active && (
          <span className="text-xs" style={{ color: "var(--muted)" }}>
            · {active.name}
          </span>
        )}
      </div>

      {/* Full-screen overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto"
          style={{ background: "var(--bg)" }}
        >
          <div className="max-w-5xl mx-auto px-6 md:px-10 py-6">
            <div className="flex items-center justify-between mb-6">
              <span className="text-sm font-bold" style={{ color: "var(--fg)" }}>
                Blooming OS
              </span>
              <button
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center w-10 h-10 rounded-md border"
                style={{ borderColor: "var(--border)", color: "var(--fg)" }}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                  <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {workspaces.length > 0 && (
              <div className="mb-8">
                <div className="section-label mb-2">Workspace</div>
                <div className="flex flex-wrap gap-2 items-center">
                  {workspaces.map((w) => {
                    const isActive = w.id === activeOrgId;
                    return (
                      <button
                        key={w.id}
                        onClick={() => switchWorkspace(w.id)}
                        className="px-3 py-1.5 rounded-md text-xs font-bold border"
                        style={{
                          borderColor: isActive ? "var(--accent)" : "var(--border)",
                          background: isActive ? "var(--accent)" : "transparent",
                          color: isActive ? "var(--on-accent)" : "var(--fg)",
                        }}
                      >
                        {w.name}
                      </button>
                    );
                  })}
                  <Link
                    href="/settings"
                    onClick={() => setOpen(false)}
                    className="px-3 py-1.5 rounded-md text-xs font-bold border"
                    style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                  >
                    + New workspace
                  </Link>
                </div>
              </div>
            )}

            <nav className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 pb-10">
              {groups.map((g) => (
                <div key={g.title}>
                  <div className="section-label mb-3">
                    {g.num ? `Essential ${g.num} — ${g.title}` : g.title}
                  </div>
                  <ul className="space-y-1">
                    {g.items.map((l) => {
                      const active = pathname === l.href || pathname?.startsWith(l.href + "/");
                      return (
                        <li key={l.href}>
                          <Link
                            href={l.href}
                            className="block py-1.5 text-2xl md:text-3xl font-bold leading-tight transition-colors"
                            style={{ color: active ? "var(--accent)" : "var(--fg)" }}
                          >
                            {l.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div
              className="mt-8 pt-6 border-t flex items-center justify-between text-xs"
              style={{ borderColor: "var(--border)", color: "var(--muted)" }}
            >
              <span className="truncate">{email}</span>
              <form action="/auth/signout" method="post">
                <button className="hover:opacity-80" style={{ color: "var(--accent-secondary)" }}>
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
