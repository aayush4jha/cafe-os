import Link from "next/link";
import { Receipt } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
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

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const user = await requireAdmin();
  const supabase = await createClient();

  let q = supabase
    .from("orders")
    .select("id, order_number, order_type, status, payment_status, total_minor, created_at")
    .eq("organization_id", user.organization_id!)
    .order("created_at", { ascending: false })
    .limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  const { data: orders } = await q;

  const states = ["", "draft", "confirmed", "sent_to_kitchen", "preparing", "ready", "served", "completed", "cancelled"];

  return (
    <>
      <Topbar title="Orders" subtitle="Everything that's gone through the POS" />
      <main className="p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {states.map((s) => (
            <Link
              key={s || "all"}
              href={s ? `/admin/orders?status=${s}` : `/admin/orders`}
              className={
                (sp.status ?? "") === s
                  ? "btn btn-primary h-8 px-3 text-xs capitalize"
                  : "btn h-8 px-3 text-xs capitalize"
              }
            >
              {s ? s.replace("_", " ") : "All"}
            </Link>
          ))}
        </div>

        {(orders ?? []).length === 0 ? (
          <EmptyState icon={Receipt} title="No orders" body="Try clearing the filter above." />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/50 border-b border-border text-muted">
                  <th className="text-left px-4 h-10 font-medium">Order</th>
                  <th className="text-left px-4 h-10 font-medium">Type</th>
                  <th className="text-left px-4 h-10 font-medium">Status</th>
                  <th className="text-left px-4 h-10 font-medium">Payment</th>
                  <th className="text-right px-4 h-10 font-medium">Total</th>
                  <th className="text-left px-4 h-10 font-medium">Placed</th>
                </tr>
              </thead>
              <tbody>
                {(orders ?? []).map((o: any) => (
                  <tr key={o.id} className="border-b border-border last:border-b-0 hover:bg-subtle/60">
                    <td className="px-4 py-3">
                      <Link href={`/staff/orders/${o.id}`} className="font-medium hover:underline">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted capitalize">{String(o.order_type).replace("_", " ")}</td>
                    <td className="px-4 py-3"><Badge tone={STATUS_TONE[o.status]}>{String(o.status).replace("_", " ")}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={o.payment_status === "paid" ? "success" : "warn"}>{o.payment_status}</Badge></td>
                    <td className="px-4 py-3 text-right font-medium">{formatMoney(o.total_minor)}</td>
                    <td className="px-4 py-3 text-muted">{formatDateTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
