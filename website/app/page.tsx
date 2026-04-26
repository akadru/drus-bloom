import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-semibold">Dru&apos;s Bloom</h1>
        <p className="text-[var(--muted)]">Your team operating system.</p>
        <Link
          href="/login"
          className="inline-block bg-[var(--accent)] text-black font-medium rounded-md px-4 py-2 text-sm"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
