import Link from "next/link";
import { ArrowRight, Receipt, UtensilsCrossed } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Stat } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";

const STATUS_TONE: Record<string, "default" | "info" | "warn" | "success" | "danger" | "brand"> = {
  draft: "default",
  confirmed: "info",
  sent_to_kitchen: "info",
  preparing: "warn",
  ready: "brand",
  served: "success",
  completed: "success",
  cancelled: "danger",
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export default async function AdminOverview() {
  const user = await requireAdmin();
  const supabase = await createClient();

  const todayIso = startOfToday().toISOString();

  const [todayOrdersRes, recentOrdersRes, menuItemsRes, inventoryRes] = await Promise.all([
    supabase
      .from("orders")
      .select("subtotal_minor, tax_minor, discount_minor, total_minor, status, created_at")
      .eq("organization_id", user.organization_id!)
      .gte("created_at", todayIso),
    supabase
      .from("orders")
      .select("id, order_number, status, payment_status, total_minor, created_at, order_type")
      .eq("organization_id", user.organization_id!)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", user.organization_id!),
    supabase
      .from("inventory_items")
      .select("current_stock, min_stock")
      .eq("organization_id", user.organization_id!)
      .eq("is_active", true),
  ]);
  const lowStockCount = ((inventoryRes.data ?? []) as any[]).filter(
    (r) => Number(r.current_stock) <= Number(r.min_stock)
  ).length;

  const todayRows = (todayOrdersRes.data ?? []).filter((o: any) => o.status !== "cancelled");
  const revenueMinor = todayRows.reduce((s: number, o: any) => s + Number(o.total_minor ?? 0), 0);
  const ordersCount = todayRows.length;
  const aovMinor = ordersCount ? Math.round(revenueMinor / ordersCount) : 0;

  return (
    <>
      <Topbar title="Overview" subtitle="A live picture of your cafe" />
      <main className="p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Today's revenue" value={formatMoney(revenueMinor)} tone="brand" />
          <Stat label="Orders today" value={ordersCount} />
          <Stat label="Avg order value" value={formatMoney(aovMinor)} />
          <Stat
            label="Low-stock items"
            value={lowStockCount}
            tone={lowStockCount > 0 ? "warn" : "default"}
            hint={<Link href="/admin/inventory" className="hover:underline">Open inventory →</Link>}
          />
        </div>

        <div className="grid lg:grid-cols-[2fr_1fr] gap-4">
          <div className="card">
            <div className="h-12 px-5 flex items-center justify-between border-b border-border">
              <h3 className="font-semibold">Recent orders</h3>
              <Link href="/admin/orders" className="text-xs text-muted hover:text-fg inline-flex items-center gap-1">
                See all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {(recentOrdersRes.data ?? []).length === 0 ? (
              <div className="p-10 text-center text-sm text-muted">
                <Receipt className="h-5 w-5 mx-auto mb-2" />
                No orders yet. Open the POS to take the first one.
              </div>
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {(recentOrdersRes.data ?? []).map((o: any) => (
                    <tr key={o.id} className="border-b border-border last:border-b-0 hover:bg-subtle/40">
                      <td className="px-5 py-3">
                        <Link href={`/staff/orders/${o.id}`} className="font-medium hover:underline">
                          {o.order_number}
                        </Link>
                        <div className="text-xs text-muted capitalize">{String(o.order_type).replace("_", " ")}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={STATUS_TONE[o.status] ?? "default"}>{String(o.status).replace("_", " ")}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(o.total_minor)}</td>
                      <td className="px-5 py-3 text-right text-xs text-muted">{formatDateTime(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card p-5">
            <h3 className="font-semibold">Getting started</h3>
            <ol className="mt-3 space-y-3 text-sm">
              <li>
                <Link href="/admin/menu" className="font-medium hover:underline inline-flex items-center gap-1">
                  <UtensilsCrossed className="h-4 w-4" /> Build your menu
                </Link>
                <div className="text-xs text-muted">
                  {(menuItemsRes as any).count ?? 0} items so far.
                </div>
              </li>
              <li>
                <Link href="/admin/branches" className="font-medium hover:underline">Add tables & stations</Link>
                <div className="text-xs text-muted">Set up your floor and kitchen prep areas.</div>
              </li>
              <li>
                <Link href="/admin/employees" className="font-medium hover:underline">Invite staff</Link>
                <div className="text-xs text-muted">Each role sees only what it needs.</div>
              </li>
              <li>
                <Link href="/staff/pos" className="font-medium hover:underline">Take an order</Link>
                <div className="text-xs text-muted">Watch it flow to the KDS in real time.</div>
              </li>
            </ol>
          </div>
        </div>
      </main>
    </>
  );
}
