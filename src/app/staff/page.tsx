import { Topbar } from "@/components/shell/topbar";
import { getSessionUser } from "@/lib/auth";

export default async function StaffHome() {
  const user = await getSessionUser();
  return (
    <>
      <Topbar title={`Good day, ${user?.full_name ?? user?.email ?? ""}`} subtitle="Your shift at a glance" />
      <main className="p-6">
        <div className="card p-10 text-center">
          <h2 className="text-lg font-semibold">Phase 1 — foundation</h2>
          <p className="mt-2 text-sm text-muted max-w-xl mx-auto">
            You are signed in with role <span className="font-medium capitalize">{user?.role ?? "—"}</span>. The
            POS, tables, and kitchen display are coming online in Phase 2.
          </p>
        </div>
      </main>
    </>
  );
}
