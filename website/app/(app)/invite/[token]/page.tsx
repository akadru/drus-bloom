import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();

  const { data: orgId, error } = await supabase.rpc("accept_invite", { invite_token: token });

  if (!error && orgId) {
    redirect("/home");
  }

  return (
    <div className="max-w-xl mx-auto pt-12 space-y-4">
      <div className="section-label">Invite</div>
      <h1 className="text-3xl font-bold">This invite can&apos;t be accepted.</h1>
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        The link may have expired, already been used, been revoked, or be addressed to a different email.
        Ask the org admin for a new one.
      </p>
      <a
        href="/home"
        className="inline-block px-4 py-2 rounded-md text-sm font-bold"
        style={{ background: "var(--accent)", color: "var(--on-accent)" }}
      >
        Go to home
      </a>
    </div>
  );
}
