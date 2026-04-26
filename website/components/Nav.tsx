import Link from "next/link";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/vision", label: "Vision" },
  { href: "/rocks", label: "Rocks" },
  { href: "/scorecard", label: "Scorecard" },
  { href: "/accountability", label: "Accountability" },
  { href: "/issues", label: "Issues" },
  { href: "/todos", label: "To-Dos" },
  { href: "/headlines", label: "Headlines" },
  { href: "/meetings", label: "Meetings" },
];

export default function Nav({ email }: { email?: string }) {
  return (
    <aside className="w-56 shrink-0 border-r border-[var(--border)] p-4 flex flex-col gap-1">
      <div className="font-semibold mb-4">Dru&apos;s Bloom</div>
      <nav className="flex flex-col gap-1 text-sm">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="px-2 py-1.5 rounded hover:bg-white/5 text-[var(--fg)]"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto pt-4 border-t border-[var(--border)] text-xs text-[var(--muted)]">
        <div className="truncate mb-2">{email}</div>
        <form action="/auth/signout" method="post">
          <button className="text-left hover:text-[var(--fg)]">Sign out</button>
        </form>
      </div>
    </aside>
  );
}
