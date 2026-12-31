import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";

function daysBack(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const user = await requireAdmin();
  const supabase = await createClient();

  const to = sp.to ?? new Date().toISOString().slice(0, 10);
  const from = sp.from ?? daysBack(29);

  const toTs = new Date(to + "T23:59:59.999Z").toISOString();
  const fromTs = new Date(from + "T00:00:00.000Z").toISOString();

  const [{ data: items }, { data: orders }, { data: byHour }] = await Promise.all([
    supabase
      .from("item_profitability")
      .select("*")
      .eq("organization_id", user.organization_id!)
      .order("revenue_minor", { ascending: false })
      .limit(20),
    supabase
      .from("orders")
      .select("created_by, total_minor, created_at, status")
      .eq("organization_id", user.organization_id!)
      .gte("created_at", fromTs)
      .lte("created_at", toTs)
      .neq("status", "cancelled"),
    supabase
      .from("orders")
      .select("created_at, total_minor, status")
      .eq("organization_id", user.organization_id!)
      .gte("created_at", fromTs)
      .lte("created_at", toTs)
      .neq("status", "cancelled"),
  ]);

  // By staff
  const byStaff = new Map<string, { count: number; total: number }>();
  for (const o of orders ?? []) {
    const key = (o.created_by as string) ?? "unknown";
    const prev = byStaff.get(key) ?? { count: 0, total: 0 };
    byStaff.set(key, { count: prev.count + 1, total: prev.total + Number(o.total_minor) });
  }
  const staffIds = Array.from(byStaff.keys()).filter((x) => x !== "unknown");
  let names: Record<string, string> = {};
  if (staffIds.length) {
    const { data } = await supabase.from("employees").select("user_id, full_name").in("user_id", staffIds);
    for (const e of data ?? []) names[e.user_id as string] = (e.full_name as string) ?? "—";
  }

  // By hour
  const hours = new Array(24).fill(0).map(() => ({ orders: 0, total: 0 }));
  for (const o of byHour ?? []) {
    const h = new Date(o.created_at as string).getHours();
    hours[h].orders += 1;
    hours[h].total += Number(o.total_minor);
  }
  const maxOrders = Math.max(1, ...hours.map((h) => h.orders));

  return (
    <>
      <Topbar title="Reports" subtitle="Everything on one page, sliced the useful ways" />
      <main className="p-6 space-y-6 max-w-6xl">
        <form className="flex items-end gap-3 flex-wrap">
          <div className="space-y-1">
            <label className="label">From</label>
            <input name="from" type="date" defaultValue={from} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label">To</label>
            <input name="to" type="date" defaultValue={to} className="input" />
          </div>
          <button className="btn">Apply</button>
        </form>

        <section>
          <h2 className="font-semibold mb-3">Best sellers (all time)</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/50 border-b border-border text-muted">
                  <th className="text-left px-4 h-10 font-medium">Item</th>
                  <th className="text-right px-4 h-10 font-medium">Qty</th>
                  <th className="text-right px-4 h-10 font-medium">Revenue</th>
                  <th className="text-right px-4 h-10 font-medium">COGS</th>
                  <th className="text-right px-4 h-10 font-medium">Contribution</th>
                  <th className="text-right px-4 h-10 font-medium">Margin</th>
                </tr>
              </thead>
              <tbody>
                {(items ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-sm text-muted">No sales yet.</td></tr>
                ) : (items ?? []).map((i: any) => (
                  <tr key={i.menu_item_id} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-3 font-medium">{i.name}</td>
                    <td className="px-4 py-3 text-right">{i.qty_sold}</td>
                    <td className="px-4 py-3 text-right">{formatMoney(i.revenue_minor)}</td>
                    <td className="px-4 py-3 text-right text-muted">{formatMoney(i.cogs_minor)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatMoney(i.contribution_minor)}</td>
                    <td className="px-4 py-3 text-right">{i.margin_percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">By staff (period)</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/50 border-b border-border text-muted">
                  <th className="text-left px-4 h-10 font-medium">Staff</th>
                  <th className="text-right px-4 h-10 font-medium">Orders</th>
                  <th className="text-right px-4 h-10 font-medium">Total rung up</th>
                  <th className="text-right px-4 h-10 font-medium">Avg order</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(byStaff.entries()).sort((a, b) => b[1].total - a[1].total).map(([id, v]) => (
                  <tr key={id} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-3">{names[id] ?? "Unknown"}</td>
                    <td className="px-4 py-3 text-right">{v.count}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatMoney(v.total)}</td>
                    <td className="px-4 py-3 text-right text-muted">{formatMoney(v.count ? v.total / v.count : 0)}</td>
                  </tr>
                ))}
                {byStaff.size === 0 && <tr><td className="px-4 py-6 text-sm text-muted" colSpan={4}>No activity.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">Peak hours</h2>
          <div className="card p-5">
            <div
              className="grid gap-1 h-32 items-end"
              style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
            >
              {hours.map((h, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-md bg-brand/70"
                    style={{ height: `${(h.orders / maxOrders) * 100}%`, minHeight: h.orders ? 2 : 0 }}
                    title={`${i}:00 — ${h.orders} orders, ${formatMoney(h.total)}`}
                  />
                  <div className="text-[10px] text-muted">{i}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs text-muted">Hour-of-day, orders in the selected period.</div>
          </div>
        </section>
      </main>
    </>
  );
}
