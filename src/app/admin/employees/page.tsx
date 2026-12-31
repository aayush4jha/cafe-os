import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { Users } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { addEmployee, deleteEmployee, updateEmployeeRole } from "./actions";

export default async function AdminEmployees() {
  const user = await requireAdmin();
  const supabase = await createClient();

  const [{ data: employees }, { data: branches }] = await Promise.all([
    supabase
      .from("employees")
      .select("*")
      .eq("organization_id", user.organization_id!)
      .order("created_at", { ascending: false }),
    supabase.from("branches").select("id, name").eq("organization_id", user.organization_id!),
  ]);

  const ROLES = ["owner", "admin", "manager", "cashier", "waiter", "kitchen", "barista", "inventory"] as const;

  return (
    <>
      <Topbar title="Team" subtitle="Who works here, and what they can see" />
      <main className="p-6 space-y-6 max-w-5xl">
        <div className="grid lg:grid-cols-[1fr_380px] gap-4">
          <div className="card overflow-hidden">
            {(employees ?? []).length === 0 ? (
              <EmptyState icon={Users} title="No teammates yet" body="Add your first staff member on the right." />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">Name</th>
                    <th className="text-left px-4 h-10 font-medium">Contact</th>
                    <th className="text-left px-4 h-10 font-medium">Role</th>
                    <th className="text-left px-4 h-10 font-medium">Status</th>
                    <th className="text-left px-4 h-10 font-medium">Joined</th>
                    <th className="px-4 h-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {(employees ?? []).map((e: any) => (
                    <tr key={e.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{e.full_name}</td>
                      <td className="px-4 py-3 text-muted">{e.email ?? e.phone ?? "—"}</td>
                      <td className="px-4 py-3">
                        <form action={updateEmployeeRole} className="inline-flex gap-1">
                          <input type="hidden" name="id" value={e.id} />
                          <select name="role" defaultValue={e.role} className="input h-8 text-xs w-32">
                            {ROLES.map((r) => <option key={r}>{r}</option>)}
                          </select>
                          <button className="btn h-8 px-2 text-xs">Save</button>
                        </form>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={e.status === "active" ? "success" : "warn"}>{e.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-muted">{formatDate(e.joined_at)}</td>
                      <td className="px-4 py-3 text-right">
                        {e.role !== "owner" && (
                          <form action={deleteEmployee}>
                            <input type="hidden" name="id" value={e.id} />
                            <button className="btn h-8 px-2 text-xs text-danger">Remove</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <form action={addEmployee} className="card p-4 space-y-3 h-fit">
            <h3 className="font-semibold text-sm">Add teammate</h3>
            <p className="text-xs text-muted">Creates a staff profile without login. Share a sign-up link separately; we'll link accounts by email.</p>
            <div className="space-y-1">
              <label className="label" htmlFor="full_name">Full name</label>
              <input id="full_name" name="full_name" required className="input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="label" htmlFor="email">Email</label>
                <input id="email" name="email" type="email" className="input" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="phone">Phone</label>
                <input id="phone" name="phone" className="input" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="label" htmlFor="role">Role</label>
                <select id="role" name="role" className="input">
                  {ROLES.filter(r => r !== "owner").map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="branch_id">Branch</label>
                <select id="branch_id" name="branch_id" className="input">
                  <option value="">—</option>
                  {(branches ?? []).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            </div>
            <button className="btn btn-primary w-full">Add</button>
          </form>
        </div>
      </main>
    </>
  );
}
