import { Plus, Store, Trash2 } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { createBranch, createStation, createTable, deleteStation, deleteTable } from "./actions";

const STATUS_TONE: Record<string, "success" | "warn" | "danger" | "info" | "default"> = {
  available: "success",
  occupied: "warn",
  reserved: "info",
  cleaning: "default",
  blocked: "danger",
};

export default async function AdminBranches() {
  const user = await requireAdmin();
  const supabase = await createClient();

  const [branches, tables, stations] = await Promise.all([
    supabase.from("branches").select("*").eq("organization_id", user.organization_id!).order("created_at"),
    supabase.from("tables").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase.from("kitchen_stations").select("*").eq("organization_id", user.organization_id!).order("name"),
  ]);

  return (
    <>
      <Topbar title="Branches, tables & stations" subtitle="Floor plan and prep stations" />
      <main className="p-6 space-y-8 max-w-6xl">
        {/* Branches */}
        <section>
          <h2 className="font-semibold mb-3 flex items-center gap-2"><Store className="h-4 w-4" /> Branches</h2>
          <div className="grid lg:grid-cols-[1fr_380px] gap-4">
            <div className="card divide-y divide-border">
              {(branches.data ?? []).map((b) => (
                <div key={b.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      {b.name}
                      {b.is_default && <Badge tone="brand">Default</Badge>}
                    </div>
                    <div className="text-xs text-muted">{b.address ?? "No address"}</div>
                  </div>
                </div>
              ))}
            </div>
            <form action={createBranch} className="card p-4 space-y-3 h-fit">
              <div className="space-y-1">
                <label className="label" htmlFor="b_name">New branch</label>
                <input id="b_name" name="name" required className="input" placeholder="MG Road outlet" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="b_addr">Address</label>
                <input id="b_addr" name="address" className="input" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="b_phone">Phone</label>
                <input id="b_phone" name="phone" className="input" />
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add branch
              </button>
            </form>
          </div>
        </section>

        {/* Tables */}
        <section>
          <h2 className="font-semibold mb-3">Tables</h2>
          <div className="grid lg:grid-cols-[1fr_320px] gap-4">
            <div className="card overflow-hidden">
              {(tables.data ?? []).length === 0 ? (
                <div className="p-6 text-sm text-muted">No tables yet. Add some with a name like T1, T2.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-subtle/50 border-b border-border text-muted">
                      <th className="text-left px-4 h-10 font-medium">Table</th>
                      <th className="text-left px-4 h-10 font-medium">Area</th>
                      <th className="text-right px-4 h-10 font-medium">Seats</th>
                      <th className="text-center px-4 h-10 font-medium">Status</th>
                      <th className="px-4 h-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(tables.data ?? []).map((t) => (
                      <tr key={t.id} className="border-b border-border last:border-b-0">
                        <td className="px-4 py-3 font-medium">{t.name}</td>
                        <td className="px-4 py-3 text-muted">{t.area ?? "—"}</td>
                        <td className="px-4 py-3 text-right">{t.seats}</td>
                        <td className="px-4 py-3 text-center">
                          <Badge tone={STATUS_TONE[t.status as string] ?? "default"}>{t.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <form action={deleteTable}>
                            <input type="hidden" name="id" value={t.id as string} />
                            <button className="btn h-8 w-8 px-0" aria-label="Delete">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <form action={createTable} className="card p-4 space-y-3 h-fit">
              <h3 className="font-semibold text-sm">Add table</h3>
              <div className="space-y-1">
                <label className="label" htmlFor="t_branch">Branch</label>
                <select id="t_branch" name="branch_id" required className="input">
                  {(branches.data ?? []).map((b) => (
                    <option key={b.id} value={b.id as string}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label" htmlFor="t_name">Name</label>
                  <input id="t_name" name="name" required className="input" placeholder="T1" />
                </div>
                <div className="space-y-1">
                  <label className="label" htmlFor="t_seats">Seats</label>
                  <input id="t_seats" name="seats" type="number" min={1} defaultValue={2} className="input" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="t_area">Area</label>
                <input id="t_area" name="area" className="input" placeholder="Patio" />
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add table
              </button>
            </form>
          </div>
        </section>

        {/* Stations */}
        <section>
          <h2 className="font-semibold mb-3">Kitchen stations</h2>
          <div className="grid lg:grid-cols-[1fr_320px] gap-4">
            <div className="card divide-y divide-border">
              {(stations.data ?? []).length === 0 ? (
                <div className="p-6 text-sm text-muted">No stations yet. Create one for each prep area.</div>
              ) : (
                (stations.data ?? []).map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="font-medium">{s.name}</div>
                      <div className="text-xs text-muted capitalize">{String(s.kind).replace("_", " ")}</div>
                    </div>
                    <form action={deleteStation}>
                      <input type="hidden" name="id" value={s.id as string} />
                      <button className="btn h-8 w-8 px-0" aria-label="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                ))
              )}
            </div>
            <form action={createStation} className="card p-4 space-y-3 h-fit">
              <div className="space-y-1">
                <label className="label" htmlFor="s_name">Station name</label>
                <input id="s_name" name="name" required className="input" placeholder="Barista" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="s_kind">Kind</label>
                <select id="s_kind" name="kind" className="input">
                  <option value="beverage">Beverages</option>
                  <option value="hot_kitchen">Hot kitchen</option>
                  <option value="bakery">Bakery / desserts</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="s_branch">Branch (optional)</label>
                <select id="s_branch" name="branch_id" className="input">
                  <option value="">All branches</option>
                  {(branches.data ?? []).map((b) => (
                    <option key={b.id} value={b.id as string}>{b.name}</option>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add station
              </button>
            </form>
          </div>
        </section>
      </main>
    </>
  );
}
