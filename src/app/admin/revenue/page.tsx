import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Stat } from "@/components/ui/stat";
import { formatMoney } from "@/lib/money";
import { RevenueChart } from "@/components/ui/line-chart";

function daysBack(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export default async function RevenueAnalytics({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const user = await requireAdmin();
  const supabase = await createClient();

  const to = sp.to ?? new Date().toISOString().slice(0, 10);
  const from = sp.from ?? daysBack(29);

  const [{ data: sales }, { data: expenses }, { data: payments }] = await Promise.all([
    supabase
      .from("daily_sales")
      .select("*")
      .eq("organization_id", user.organization_id!)
      .gte("day", from)
      .lte("day", to)
      .order("day"),
    supabase
      .from("expenses")
      .select("amount_minor, occurred_on")
      .eq("organization_id", user.organization_id!)
      .gte("occurred_on", from)
      .lte("occurred_on", to),
    supabase
      .from("payment_method_daily")
      .select("*")
      .eq("organization_id", user.organization_id!)
      .gte("day", from)
      .lte("day", to),
  ]);

  const rows = sales ?? [];
  const grossSales = rows.reduce((s: number, r: any) => s + Number(r.gross_sales_minor), 0);
  const discounts = rows.reduce((s: number, r: any) => s + Number(r.discounts_minor), 0);
  const taxCollected = rows.reduce((s: number, r: any) => s + Number(r.tax_minor), 0);
  const netSales = rows.reduce((s: number, r: any) => s + Number(r.net_sales_minor), 0);
  const cogs = rows.reduce((s: number, r: any) => s + Number(r.cogs_minor), 0);
  const grossProfit = netSales - cogs;
  const totalExpenses = (expenses ?? []).reduce((s: number, e: any) => s + Number(e.amount_minor), 0);
  const netProfit = grossProfit - totalExpenses;
  const grossMargin = netSales > 0 ? (grossProfit / netSales) * 100 : 0;
  const netMargin = netSales > 0 ? (netProfit / netSales) * 100 : 0;

  const chartData = rows.map((r: any) => ({
    day: r.day.slice(5),
    net: Number(r.net_sales_minor),
    cogs: Number(r.cogs_minor),
    profit: Number(r.net_sales_minor) - Number(r.cogs_minor),
  }));

  const methodTotals = new Map<string, number>();
  for (const p of payments ?? []) {
    methodTotals.set(p.method, (methodTotals.get(p.method) ?? 0) + Number(p.amount_minor));
  }

  return (
    <>
      <Topbar title="Revenue & profit" subtitle="How the business actually did" />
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

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Net sales" value={formatMoney(netSales)} tone="brand" />
          <Stat
            label="Gross profit"
            value={formatMoney(grossProfit)}
            hint={`${grossMargin.toFixed(1)}% gross margin`}
            tone="success"
          />
          <Stat label="Expenses" value={formatMoney(totalExpenses)} tone="warn" />
          <Stat
            label="Net profit"
            value={formatMoney(netProfit)}
            hint={`${netMargin.toFixed(1)}% net margin`}
            tone={netProfit >= 0 ? "success" : "danger"}
          />
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-3">Daily trend</h3>
          {chartData.length === 0 ? (
            <div className="h-56 grid place-items-center text-sm text-muted">No sales in this period.</div>
          ) : (
            <RevenueChart data={chartData} />
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <div className="card overflow-hidden">
            <div className="h-11 px-5 flex items-center border-b border-border"><h3 className="font-semibold">Daily P&amp;L</h3></div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/40 border-b border-border text-muted">
                  <th className="text-left px-4 h-9 font-medium">Day</th>
                  <th className="text-right px-4 h-9 font-medium">Orders</th>
                  <th className="text-right px-4 h-9 font-medium">Net sales</th>
                  <th className="text-right px-4 h-9 font-medium">COGS</th>
                  <th className="text-right px-4 h-9 font-medium">Gross profit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => {
                  const gp = Number(r.net_sales_minor) - Number(r.cogs_minor);
                  return (
                    <tr key={r.day} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-2 text-muted">{r.day}</td>
                      <td className="px-4 py-2 text-right">{r.orders}</td>
                      <td className="px-4 py-2 text-right">{formatMoney(r.net_sales_minor)}</td>
                      <td className="px-4 py-2 text-right text-muted">{formatMoney(r.cogs_minor)}</td>
                      <td className={`px-4 py-2 text-right font-medium ${gp >= 0 ? "text-success" : "text-danger"}`}>
                        {formatMoney(gp)}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td className="px-4 py-6 text-sm text-muted" colSpan={5}>No data.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="card overflow-hidden">
            <div className="h-11 px-5 flex items-center border-b border-border"><h3 className="font-semibold">Payment mix</h3></div>
            <table className="w-full text-sm">
              <tbody>
                {Array.from(methodTotals.entries()).sort((a, b) => b[1] - a[1]).map(([m, amt]) => {
                  const total = Array.from(methodTotals.values()).reduce((s, x) => s + x, 0);
                  const pct = total > 0 ? (amt / total) * 100 : 0;
                  return (
                    <tr key={m} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 capitalize font-medium">{m}</td>
                      <td className="px-4 py-3 text-right text-muted">{pct.toFixed(1)}%</td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(amt)}</td>
                    </tr>
                  );
                })}
                {methodTotals.size === 0 && <tr><td className="px-4 py-6 text-sm text-muted">No payments in period.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="font-semibold mb-3">How these numbers add up</h3>
          <dl className="text-sm grid md:grid-cols-2 gap-x-6 gap-y-1">
            <div className="flex justify-between"><dt className="text-muted">Gross sales</dt><dd>{formatMoney(grossSales)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Discounts</dt><dd>− {formatMoney(discounts)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Net sales</dt><dd className="font-medium">{formatMoney(netSales)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Tax collected</dt><dd>{formatMoney(taxCollected)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">COGS</dt><dd>− {formatMoney(cogs)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Operating expenses</dt><dd>− {formatMoney(totalExpenses)}</dd></div>
            <div className="flex justify-between border-t border-border pt-2 md:col-span-2">
              <dt className="font-medium">Net operating profit</dt>
              <dd className={`font-semibold ${netProfit >= 0 ? "text-success" : "text-danger"}`}>{formatMoney(netProfit)}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted mt-3">
            Net sales exclude tax. COGS comes from recipe ingredients at the moment of each sale, so re-costing today doesn't change past numbers.
          </p>
        </div>
      </main>
    </>
  );
}
