import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-2xl text-center space-y-6 reveal">
        <div className="section-label">A multi-business operating system</div>
        <h1 className="text-6xl font-bold tracking-tight">Blooming OS</h1>
        <p className="text-xl" style={{ color: "var(--muted)" }}>
          Run every business on the same disciplined system. One Bloom Weekly. One Scorecard.
          One Plan. The 8 Essentials, lived weekly.
        </p>
        <div className="flex gap-3 justify-center">
          <Link
            href="/home"
            className="inline-block rounded-md px-5 py-2.5 text-sm font-bold"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
          >
            Enter app
          </Link>
        </div>
      </div>
    </main>
  );
}
