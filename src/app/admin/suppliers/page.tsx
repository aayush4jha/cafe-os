import Link from "next/link";
import { Plus, Trash2, Truck } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/empty";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { createSupplier, deleteSupplier } from "./actions";
import { ProcurementClient } from "./procurement-client";

const PO_TONE: Record<string, "default" | "info" | "warn" | "success" | "danger"> = {
  draft: "default",
  sent: "info",
  partial: "warn",
  received: "success",
  cancelled: "danger",
};

export default async function AdminSuppliers() {
  const user = await requireAdmin();
  const supabase = await createClient();

  const [suppliers, inventory, pos, grns] = await Promise.all([
    supabase.from("suppliers").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase.from("inventory_items").select("id, name, unit, unit_cost_minor").eq("organization_id", user.organization_id!).order("name"),
    supabase
      .from("purchase_orders")
      .select("id, po_number, status, total_minor, expected_on, created_at, suppliers(name), purchase_order_items(id, inventory_item_id, quantity, received_qty, unit, inventory_items(name))")
      .eq("organization_id", user.organization_id!)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("goods_received_notes")
      .select("id, grn_number, total_minor, received_at, suppliers(name), purchase_orders(po_number)")
      .eq("organization_id", user.organization_id!)
      .order("received_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <>
      <Topbar title="Suppliers & procurement" subtitle="Vendors, purchase orders, and goods received" />
      <main className="p-6 space-y-8 max-w-6xl">
        <section>
          <h2 className="font-semibold mb-3 flex items-center gap-2"><Truck className="h-4 w-4" /> Suppliers</h2>
          <div className="grid lg:grid-cols-[1fr_380px] gap-4">
            <div className="card overflow-hidden">
              {(suppliers.data ?? []).length === 0 ? (
                <EmptyState icon={Truck} title="No suppliers yet" body="Add your dairy, roaster, baker, and packaging partner." />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-subtle/50 border-b border-border text-muted">
                      <th className="text-left px-4 h-10 font-medium">Supplier</th>
                      <th className="text-left px-4 h-10 font-medium">Contact</th>
                      <th className="text-left px-4 h-10 font-medium">GSTIN</th>
                      <th className="px-4 h-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(suppliers.data ?? []).map((s: any) => (
                      <tr key={s.id} className="border-b border-border last:border-b-0">
                        <td className="px-4 py-3">
                          <div className="font-medium">{s.name}</div>
                          <div className="text-xs text-muted">{s.contact_person ?? "—"}</div>
                        </td>
                        <td className="px-4 py-3 text-muted">
                          <div>{s.phone ?? "—"}</div>
                          <div className="text-xs">{s.email ?? ""}</div>
                        </td>
                        <td className="px-4 py-3 text-muted">{s.gstin ?? "—"}</td>
                        <td className="px-4 py-3 text-right">
                          <form action={deleteSupplier}>
                            <input type="hidden" name="id" value={s.id} />
                            <button className="btn h-8 w-8 px-0" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <form action={createSupplier} className="card p-4 space-y-3 h-fit">
              <h3 className="font-semibold text-sm">Add supplier</h3>
              <div className="space-y-1">
                <label className="label">Name</label>
                <input name="name" required className="input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label">Contact</label>
                  <input name="contact_person" className="input" />
                </div>
                <div className="space-y-1">
                  <label className="label">Phone</label>
                  <input name="phone" className="input" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="label">Email</label>
                <input name="email" type="email" className="input" />
              </div>
              <div className="space-y-1">
                <label className="label">Address</label>
                <input name="address" className="input" />
              </div>
              <div className="space-y-1">
                <label className="label">GSTIN</label>
                <input name="gstin" className="input" />
              </div>
              <button className="btn btn-primary w-full"><Plus className="h-4 w-4" /> Add supplier</button>
            </form>
          </div>
        </section>

        <ProcurementClient
          suppliers={(suppliers.data ?? []) as any}
          inventory={(inventory.data ?? []) as any}
          pos={(pos.data ?? []) as any}
        />

        <section>
          <h2 className="font-semibold mb-3">Recent purchase orders</h2>
          <div className="card overflow-hidden">
            {(pos.data ?? []).length === 0 ? (
              <div className="p-6 text-sm text-muted">No POs yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">PO</th>
                    <th className="text-left px-4 h-10 font-medium">Supplier</th>
                    <th className="text-left px-4 h-10 font-medium">Expected</th>
                    <th className="text-left px-4 h-10 font-medium">Status</th>
                    <th className="text-right px-4 h-10 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(pos.data ?? []).map((p: any) => (
                    <tr key={p.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{p.po_number}</td>
                      <td className="px-4 py-3 text-muted">{p.suppliers?.name}</td>
                      <td className="px-4 py-3 text-muted">{formatDate(p.expected_on)}</td>
                      <td className="px-4 py-3"><Badge tone={PO_TONE[p.status]}>{p.status}</Badge></td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(p.total_minor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">Recent GRN</h2>
          <div className="card overflow-hidden">
            {(grns.data ?? []).length === 0 ? (
              <div className="p-6 text-sm text-muted">No goods received notes yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">GRN</th>
                    <th className="text-left px-4 h-10 font-medium">PO</th>
                    <th className="text-left px-4 h-10 font-medium">Supplier</th>
                    <th className="text-left px-4 h-10 font-medium">Received</th>
                    <th className="text-right px-4 h-10 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(grns.data ?? []).map((g: any) => (
                    <tr key={g.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{g.grn_number}</td>
                      <td className="px-4 py-3 text-muted">{g.purchase_orders?.po_number ?? "—"}</td>
                      <td className="px-4 py-3 text-muted">{g.suppliers?.name}</td>
                      <td className="px-4 py-3 text-muted">{formatDate(g.received_at)}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(g.total_minor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <div className="text-xs text-muted">
          Need to adjust individual items? <Link href="/admin/inventory" className="underline">Go to inventory</Link>.
        </div>
      </main>
    </>
  );
}
