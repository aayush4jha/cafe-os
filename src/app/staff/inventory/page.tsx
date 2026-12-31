import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { AlertTriangle, Boxes } from "lucide-react";
import { recordWaste } from "./actions";

export default async function StaffInventory() {
  const user = await requireStaff();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("inventory_items")
    .select("*")
    .eq("organization_id", user.organization_id!)
    .order("name");

  return (
    <>
      <Topbar title="Inventory" subtitle="Record what was used, wasted, or needs reordering" />
      <main className="p-6 max-w-5xl">
        {!items || items.length === 0 ? (
          <EmptyState icon={Boxes} title="No inventory configured" body="Ask admin to add items under Admin → Inventory." />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/50 border-b border-border text-muted">
                  <th className="text-left px-4 h-10 font-medium">Item</th>
                  <th className="text-right px-4 h-10 font-medium">Stock</th>
                  <th className="text-center px-4 h-10 font-medium">Status</th>
                  <th className="text-left px-4 h-10 font-medium">Record waste</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i: any) => {
                  const low = Number(i.current_stock) <= Number(i.min_stock);
                  return (
                    <tr key={i.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{i.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {Number(i.current_stock).toLocaleString()} <span className="text-muted">{i.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {low ? <Badge tone="warn"><AlertTriangle className="h-3 w-3" /> Low</Badge> : <Badge tone="success">OK</Badge>}
                      </td>
                      <td className="px-4 py-3">
                        <form action={recordWaste} className="flex gap-2">
                          <input type="hidden" name="id" value={i.id} />
                          <input name="quantity" type="number" step="0.001" placeholder="Qty" className="input h-8 w-24" />
                          <input name="reason" placeholder="Reason" className="input h-8 flex-1" />
                          <button className="btn h-8 px-3 text-xs">Log</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
