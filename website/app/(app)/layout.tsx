import { getActiveOrgId, getUserOrgs } from "@/lib/orgContext";
import Nav from "@/components/Nav";

// Demo / preview mode: no auth gate. Pages render with whatever data Supabase
// returns (which will be empty if migrations haven't been applied), but you can
// walk every screen and interact with the UI without signing in.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [workspaces, activeOrgId] = await Promise.all([
    getUserOrgs().catch(() => []),
    getActiveOrgId().catch(() => null),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <Nav email="guest" workspaces={workspaces} activeOrgId={activeOrgId} />
      <main className="flex-1 px-6 md:px-10 pt-20 pb-10">{children}</main>
      <footer
        className="px-6 md:px-10 py-4 text-xs border-t"
        style={{ borderColor: "var(--border)", color: "var(--muted)" }}
      >
        Blooming OS implements the Bloom Growth OS™ methodology. Bloom Growth™ and Bloom
        Growth OS™ are trademarks of Winter International LLC. This platform is not affiliated
        with, endorsed by, or sponsored by Winter International LLC.
      </footer>
    </div>
  );
}
