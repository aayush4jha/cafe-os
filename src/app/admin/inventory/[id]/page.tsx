import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { adjustStock } from "../actions";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";

const MOVEMENT_TONE: Record<string, "success" | "warn" | "danger" | "default" | "info"> = {
  receipt: "success",
  consumption: "info",
  waste: "warn",
  damage: "warn",
  expiry: "warn",
  adjustment: "default",
  transfer: "default",
  return_to_supplier: "default",
  reversal: "default",
};

export default async function InventoryItemDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: item }, { data: movements }] = await Promise.all([
    supabase.from("inventory_items").select("*").eq("id", id).maybeSingle(),
    supabase.from("stock_movements").select("*").eq("inventory_item_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!item) return notFound();

  return (
    <>
      <Topbar
        title={item.name as string}
        subtitle="Stock history and adjustments"
        right={
          <Link href="/admin/inventory" className="btn h-9 px-3 text-sm">
            <ArrowLeft className="h-4 w-4" /> All inventory
          </Link>
        }
      />
      <main className="p-6 space-y-6 max-w-5xl">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5">
            <div className="label">Current stock</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">
              {Number(item.current_stock).toLocaleString()} <span className="text-muted text-base">{item.unit}</span>
            </div>
          </div>
          <div className="card p-5">
            <div className="label">Unit cost</div>
            <div className="mt-2 text-2xl font-semibold">{formatMoney(item.unit_cost_minor as number)}</div>
          </div>
          <div className="card p-5">
            <div className="label">On-hand value</div>
            <div className="mt-2 text-2xl font-semibold">
              {formatMoney(Number(item.current_stock) * Number(item.unit_cost_minor))}
            </div>
          </div>
          <div className="card p-5">
            <div className="label">Reorder at</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">
              {Number(item.reorder_level).toLocaleString()} <span className="text-muted text-base">{item.unit}</span>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1fr_320px] gap-4 items-start">
          <div className="card overflow-hidden">
            <div className="h-12 px-5 flex items-center border-b border-border">
              <h3 className="font-semibold">Stock movements</h3>
            </div>
            {(movements ?? []).length === 0 ? (
              <div className="p-6 text-sm text-muted">No movements yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/40 border-b border-border text-muted">
                    <th className="text-left px-4 h-9 font-medium">When</th>
                    <th className="text-left px-4 h-9 font-medium">Kind</th>
                    <th className="text-right px-4 h-9 font-medium">Qty</th>
                    <th className="text-left px-4 h-9 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(movements ?? []).map((m: any) => (
                    <tr key={m.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-2 text-muted">{formatDateTime(m.created_at)}</td>
                      <td className="px-4 py-2">
                        <Badge tone={MOVEMENT_TONE[m.kind as string] ?? "default"}>{String(m.kind).replace("_", " ")}</Badge>
                      </td>
                      <td className={`px-4 py-2 text-right tabular-nums ${Number(m.quantity) < 0 ? "text-danger" : "text-success"}`}>
                        {Number(m.quantity) > 0 ? "+" : ""}
                        {Number(m.quantity)}
                      </td>
                      <td className="px-4 py-2 text-muted">{m.reason ?? m.reference ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <form action={adjustStock} className="card p-4 space-y-3">
            <input type="hidden" name="inventory_item_id" value={item.id as string} />
            <h3 className="font-semibold text-sm">Adjust stock</h3>
            <div className="space-y-1">
              <label className="label" htmlFor="kind">Type</label>
              <select id="kind" name="kind" className="input">
                <option value="receipt">Receipt (+)</option>
                <option value="waste">Waste (−)</option>
                <option value="damage">Damage (−)</option>
                <option value="expiry">Expiry (−)</option>
                <option value="adjustment">Manual adjustment</option>
              </select>
            </div>
            <div className="grid grid-cols-[1fr_72px] gap-2">
              <div className="space-y-1">
                <label className="label" htmlFor="quantity">Quantity</label>
                <input id="quantity" name="quantity" type="number" step="0.001" required className="input" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="sign">Sign</label>
                <select id="sign" name="sign" className="input">
                  <option value="+">+</option>
                  <option value="-">−</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="unit_cost">Unit cost (₹) — for receipts</label>
              <input id="unit_cost" name="unit_cost" type="number" step="0.01" className="input" />
            </div>
            <div className="space-y-1">
              <label className="label" htmlFor="reason">Reason</label>
              <input id="reason" name="reason" className="input" />
            </div>
            <button className="btn btn-primary w-full">Record</button>
          </form>
        </div>
      </main>
    </>
  );
}
