import Link from "next/link";
import { AlertTriangle, Boxes, Package, Plus, Trash2 } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { Stat } from "@/components/ui/stat";
import { formatMoney } from "@/lib/money";
import { createInventoryItem, deleteInventoryItem } from "./actions";

const UNITS = ["g", "kg", "ml", "l", "unit", "piece", "pack", "bottle", "slice", "box"];

export default async function InventoryAdmin() {
  const user = await requireAdmin();
  const supabase = await createClient();

  const [{ data: items }, { data: suppliers }] = await Promise.all([
    supabase.from("inventory_items").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase.from("suppliers").select("id, name").eq("organization_id", user.organization_id!).order("name"),
  ]);

  const list = items ?? [];
  const totalValue = list.reduce((s: number, i: any) => s + Number(i.current_stock) * Number(i.unit_cost_minor), 0);
  const low = list.filter((i: any) => Number(i.current_stock) <= Number(i.min_stock));

  return (
    <>
      <Topbar title="Inventory" subtitle="Every ingredient and consumable" />
      <main className="p-6 space-y-6 max-w-6xl">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Items tracked" value={list.length} />
          <Stat label="Inventory value" value={formatMoney(totalValue)} tone="brand" />
          <Stat
            label="Low stock"
            value={low.length}
            tone={low.length ? "warn" : "success"}
          />
          <Stat label="Expiring soon" value="—" hint="Add batch dates to monitor." />
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-4 items-start">
          <div className="card overflow-hidden">
            {list.length === 0 ? (
              <EmptyState icon={Boxes} title="No inventory yet" body="Add your first ingredient on the right." />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">Item</th>
                    <th className="text-right px-4 h-10 font-medium">Stock</th>
                    <th className="text-right px-4 h-10 font-medium">Unit cost</th>
                    <th className="text-right px-4 h-10 font-medium">Value</th>
                    <th className="text-center px-4 h-10 font-medium">Status</th>
                    <th className="px-4 h-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((i: any) => {
                    const lowStock = Number(i.current_stock) <= Number(i.min_stock);
                    return (
                      <tr key={i.id} className="border-b border-border last:border-b-0 hover:bg-subtle/40">
                        <td className="px-4 py-3">
                          <Link href={`/admin/inventory/${i.id}`} className="font-medium hover:underline">
                            {i.name}
                          </Link>
                          <div className="text-xs text-muted">{i.sku ?? "—"}</div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {Number(i.current_stock).toLocaleString()} <span className="text-muted">{i.unit}</span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted">{formatMoney(i.unit_cost_minor)}</td>
                        <td className="px-4 py-3 text-right tabular-nums font-medium">
                          {formatMoney(Number(i.current_stock) * Number(i.unit_cost_minor))}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {lowStock ? (
                            <Badge tone="warn"><AlertTriangle className="h-3 w-3" /> Low</Badge>
                          ) : (
                            <Badge tone="success">OK</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <form action={deleteInventoryItem}>
                            <input type="hidden" name="id" value={i.id} />
                            <button className="btn h-8 w-8 px-0" aria-label="Delete">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <form action={createInventoryItem} className="card p-4 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-2"><Package className="h-4 w-4" /> New item</h3>
            <div className="space-y-1">
              <label className="label" htmlFor="name">Name</label>
              <input id="name" name="name" required className="input" placeholder="Milk" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="label" htmlFor="unit">Unit</label>
                <select id="unit" name="unit" className="input">
                  {UNITS.map((u) => <option key={u}>{u}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="sku">SKU</label>
                <input id="sku" name="sku" className="input" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="label" htmlFor="min_stock">Min stock</label>
                <input id="min_stock" name="min_stock" type="number" step="0.001" defaultValue={0} className="input" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="reorder_level">Reorder level</label>
                <input id="reorder_level" name="reorder_level" type="number" step="0.001" defaultValue={0} className="input" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="unit_cost">Unit cost (₹)</label>
              <input id="unit_cost" name="unit_cost" type="number" step="0.01" defaultValue={0} className="input" />
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="supplier_id">Preferred supplier</label>
              <select id="supplier_id" name="supplier_id" className="input">
                <option value="">—</option>
                {(suppliers ?? []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="storage_location">Storage location</label>
              <input id="storage_location" name="storage_location" className="input" placeholder="Walk-in fridge" />
            </div>
            <button className="btn btn-primary w-full">
              <Plus className="h-4 w-4" /> Add item
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
