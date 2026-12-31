import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, X } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { cancelOrder, completeOrder, recordPayment } from "../../pos/actions";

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
const PAY_TONE: Record<string, "default" | "warn" | "success" | "danger"> = {
  pending: "warn",
  partial: "warn",
  paid: "success",
  refunded: "danger",
  void: "danger",
};

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff();
  const supabase = await createClient();

  const [{ data: order }, { data: items }, { data: payments }, { data: table }] = await Promise.all([
    supabase.from("orders").select("*").eq("id", id).maybeSingle(),
    supabase.from("order_items").select("*, order_item_addons(*)").eq("order_id", id),
    supabase.from("payments").select("*").eq("order_id", id).order("created_at"),
    supabase.from("tables").select("name").eq("id", "placeholder").maybeSingle(),
  ]);
  if (!order) return notFound();

  let tableName: string | null = null;
  if (order.table_id) {
    const { data: t } = await supabase.from("tables").select("name").eq("id", order.table_id as string).maybeSingle();
    tableName = (t?.name as string | undefined) ?? null;
  }
  void table;

  const paid = Number(order.paid_minor ?? 0);
  const total = Number(order.total_minor ?? 0);
  const outstanding = Math.max(0, total - paid);

  return (
    <>
      <Topbar
        title={`Order ${order.order_number}`}
        subtitle={formatDateTime(order.created_at as string)}
        right={
          <Link href="/staff/pos" className="btn h-9 px-3 text-sm">
            <ArrowLeft className="h-4 w-4" /> New order
          </Link>
        }
      />
      <main className="p-6 space-y-6 max-w-5xl">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[order.status as string] ?? "default"}>{String(order.status).replace("_", " ")}</Badge>
          <Badge tone={PAY_TONE[order.payment_status as string] ?? "default"}>{order.payment_status}</Badge>
          <Badge>{String(order.order_type).replace("_", " ")}</Badge>
          {tableName && <Badge>Table {tableName}</Badge>}
          {(order.customer_name || order.customer_phone) && (
            <Badge>{[order.customer_name, order.customer_phone].filter(Boolean).join(" · ")}</Badge>
          )}
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-6">
          {/* LINES */}
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/50 border-b border-border text-muted">
                  <th className="text-left px-4 h-10 font-medium">Item</th>
                  <th className="text-right px-4 h-10 font-medium">Qty</th>
                  <th className="text-right px-4 h-10 font-medium">Unit</th>
                  <th className="text-right px-4 h-10 font-medium">Line</th>
                </tr>
              </thead>
              <tbody>
                {(items ?? []).map((l: any) => (
                  <tr key={l.id} className="border-b border-border last:border-b-0 align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium">{l.item_name_snapshot}</div>
                      {l.variant_name_snapshot && (
                        <div className="text-xs text-muted">{l.variant_name_snapshot}</div>
                      )}
                      {(l.order_item_addons ?? []).length > 0 && (
                        <ul className="text-xs text-muted mt-1 space-y-0.5">
                          {l.order_item_addons.map((a: any) => (
                            <li key={a.id}>+ {a.name_snapshot} × {a.quantity}</li>
                          ))}
                        </ul>
                      )}
                      {l.note && <div className="text-xs italic text-muted mt-1">"{l.note}"</div>}
                    </td>
                    <td className="px-4 py-3 text-right">{l.quantity}</td>
                    <td className="px-4 py-3 text-right text-muted">{formatMoney(l.unit_price_minor)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatMoney(l.line_total_minor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-sm">
                  <td colSpan={3} className="px-4 py-2 text-right text-muted">Subtotal</td>
                  <td className="px-4 py-2 text-right">{formatMoney(order.subtotal_minor as number)}</td>
                </tr>
                <tr className="text-sm">
                  <td colSpan={3} className="px-4 py-2 text-right text-muted">Tax</td>
                  <td className="px-4 py-2 text-right">{formatMoney(order.tax_minor as number)}</td>
                </tr>
                {(order.discount_minor as number) > 0 && (
                  <tr className="text-sm">
                    <td colSpan={3} className="px-4 py-2 text-right text-muted">Discount</td>
                    <td className="px-4 py-2 text-right">− {formatMoney(order.discount_minor as number)}</td>
                  </tr>
                )}
                <tr className="font-semibold border-t border-border">
                  <td colSpan={3} className="px-4 py-3 text-right">Total</td>
                  <td className="px-4 py-3 text-right">{formatMoney(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* PAYMENT */}
          <aside className="space-y-4">
            <div className="card p-5">
              <h3 className="font-semibold">Payment</h3>
              <div className="mt-3 text-sm space-y-1 text-muted">
                <div className="flex justify-between"><span>Total</span><span className="text-fg">{formatMoney(total)}</span></div>
                <div className="flex justify-between"><span>Paid</span><span className="text-fg">{formatMoney(paid)}</span></div>
                <div className="flex justify-between font-medium"><span className="text-fg">Outstanding</span><span className={outstanding > 0 ? "text-warn" : "text-success"}>{formatMoney(outstanding)}</span></div>
              </div>
              {outstanding > 0 && (
                <form action={recordPayment} className="mt-4 space-y-3">
                  <input type="hidden" name="order_id" value={order.id as string} />
                  <div className="grid grid-cols-2 gap-2">
                    <select name="method" className="input">
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Card</option>
                      <option value="wallet">Wallet</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      name="amount"
                      type="number"
                      step="0.01"
                      defaultValue={(outstanding / 100).toFixed(2)}
                      className="input text-right"
                      required
                    />
                  </div>
                  <input name="reference" placeholder="UPI txn ref (optional)" className="input" />
                  <button className="btn btn-primary w-full">Record payment</button>
                </form>
              )}

              {(payments ?? []).length > 0 && (
                <ul className="mt-4 text-xs text-muted space-y-1">
                  {(payments ?? []).map((p: any) => (
                    <li key={p.id} className="flex justify-between">
                      <span className="capitalize">{p.method}</span>
                      <span>{formatMoney(p.amount_minor)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5 space-y-2">
              <h3 className="font-semibold">Actions</h3>
              {order.status !== "completed" && order.status !== "cancelled" && (
                <form action={completeOrder}>
                  <input type="hidden" name="order_id" value={order.id as string} />
                  <button className="btn btn-primary w-full" disabled={outstanding > 0}>
                    <CheckCircle2 className="h-4 w-4" /> Complete order
                  </button>
                  {outstanding > 0 && (
                    <p className="text-xs text-muted mt-2">Settle payment before completing.</p>
                  )}
                </form>
              )}
              {order.status !== "cancelled" && order.status !== "completed" && (
                <form action={cancelOrder} className="mt-2">
                  <input type="hidden" name="order_id" value={order.id as string} />
                  <input name="reason" placeholder="Cancel reason" className="input mt-2" />
                  <button className="btn w-full mt-2 text-danger">
                    <X className="h-4 w-4" /> Cancel order
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
