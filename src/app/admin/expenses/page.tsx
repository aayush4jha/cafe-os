import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { Plus, Trash2, Wallet } from "lucide-react";
import { Stat } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/empty";
import { createExpense, createExpenseCategory, deleteExpense } from "./actions";

export default async function Expenses({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const user = await requireAdmin();
  const supabase = await createClient();

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date();
  monthStart.setDate(1);
  const defaultFrom = sp.from ?? monthStart.toISOString().slice(0, 10);
  const defaultTo = sp.to ?? today;

  const [{ data: categories }, { data: expenses }] = await Promise.all([
    supabase.from("expense_categories").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase
      .from("expenses")
      .select("*, expense_categories(name)")
      .eq("organization_id", user.organization_id!)
      .gte("occurred_on", defaultFrom)
      .lte("occurred_on", defaultTo)
      .order("occurred_on", { ascending: false })
      .limit(200),
  ]);

  const total = (expenses ?? []).reduce((s: number, e: any) => s + Number(e.amount_minor), 0);
  const byCat = new Map<string, number>();
  for (const e of expenses ?? []) {
    const key = e.expense_categories?.name ?? e.category_name ?? "Uncategorised";
    byCat.set(key, (byCat.get(key) ?? 0) + Number(e.amount_minor));
  }

  return (
    <>
      <Topbar title="Expenses" subtitle="Rent, salaries, utilities, and everything that leaves the business" />
      <main className="p-6 space-y-6 max-w-6xl">
        <form className="flex items-end gap-3 flex-wrap">
          <div className="space-y-1">
            <label className="label">From</label>
            <input name="from" type="date" defaultValue={defaultFrom} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label">To</label>
            <input name="to" type="date" defaultValue={defaultTo} className="input" />
          </div>
          <button className="btn">Apply</button>
        </form>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Total expenses" value={formatMoney(total)} tone="warn" />
          <Stat label="Entries" value={(expenses ?? []).length} />
          <Stat label="Categories active" value={byCat.size} />
          <Stat label="Avg per day" value={formatMoney(Math.round(total / Math.max(1, Math.ceil((+new Date(defaultTo) - +new Date(defaultFrom)) / 86400000) + 1)))} />
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-4 items-start">
          <div className="card overflow-hidden">
            {(expenses ?? []).length === 0 ? (
              <EmptyState icon={Wallet} title="No expenses in this period" body="Add your first below." />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">Date</th>
                    <th className="text-left px-4 h-10 font-medium">Category</th>
                    <th className="text-left px-4 h-10 font-medium">Vendor / description</th>
                    <th className="text-left px-4 h-10 font-medium">Method</th>
                    <th className="text-right px-4 h-10 font-medium">Amount</th>
                    <th className="px-4 h-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {(expenses ?? []).map((e: any) => (
                    <tr key={e.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 text-muted">{formatDate(e.occurred_on)}</td>
                      <td className="px-4 py-3">{e.expense_categories?.name ?? e.category_name ?? "—"}</td>
                      <td className="px-4 py-3">
                        <div>{e.vendor ?? "—"}</div>
                        {e.description && <div className="text-xs text-muted">{e.description}</div>}
                      </td>
                      <td className="px-4 py-3 text-muted capitalize">{e.payment_method}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(e.amount_minor)}</td>
                      <td className="px-4 py-3 text-right">
                        <form action={deleteExpense}>
                          <input type="hidden" name="id" value={e.id} />
                          <button className="btn h-8 w-8 px-0" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold">
                    <td colSpan={4} className="px-4 py-3 text-right text-muted">Total</td>
                    <td className="px-4 py-3 text-right">{formatMoney(total)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          <div className="space-y-4">
            <form action={createExpense} className="card p-4 space-y-3">
              <h3 className="font-semibold text-sm">Record expense</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label">Date</label>
                  <input name="occurred_on" type="date" defaultValue={today} className="input" />
                </div>
                <div className="space-y-1">
                  <label className="label">Amount (₹)</label>
                  <input name="amount" type="number" step="0.01" required className="input" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="label">Category</label>
                <select name="category_id" className="input">
                  <option value="">—</option>
                  {(categories ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="label">Vendor</label>
                <input name="vendor" className="input" />
              </div>
              <div className="space-y-1">
                <label className="label">Description</label>
                <input name="description" className="input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label">Payment method</label>
                  <select name="payment_method" className="input">
                    <option>cash</option><option>upi</option><option>card</option><option>wallet</option><option>other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="label">Invoice #</label>
                  <input name="invoice_number" className="input" />
                </div>
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add expense
              </button>
            </form>

            <form action={createExpenseCategory} className="card p-4 space-y-3">
              <h3 className="font-semibold text-sm">New category</h3>
              <input name="name" required placeholder="Rent / Salaries / Electricity…" className="input" />
              <button className="btn w-full">Add category</button>
            </form>
          </div>
        </div>
      </main>
    </>
  );
}
