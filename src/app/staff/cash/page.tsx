import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { Banknote } from "lucide-react";
import { closeCashSession, openCashSession } from "./actions";

export default async function CashSessions() {
  const user = await requireStaff();
  const supabase = await createClient();

  const [{ data: branches }, { data: sessions }] = await Promise.all([
    supabase.from("branches").select("id, name").eq("organization_id", user.organization_id!).order("created_at"),
    supabase
      .from("cash_sessions")
      .select("*, branches(name)")
      .eq("organization_id", user.organization_id!)
      .order("opened_at", { ascending: false })
      .limit(20),
  ]);

  const open = (sessions ?? []).filter((s: any) => !s.closed_at);

  return (
    <>
      <Topbar title="Cash drawer" subtitle="Open, count, and close shift drawers" />
      <main className="p-6 space-y-6 max-w-5xl">
        <div className="grid lg:grid-cols-[1fr_320px] gap-4">
          <div className="space-y-3">
            {open.length === 0 ? (
              <EmptyState icon={Banknote} title="No open drawer" body="Open a drawer with an opening float before cash sales." />
            ) : (
              open.map((s: any) => (
                <form key={s.id} action={closeCashSession} className="card p-5 space-y-3">
                  <input type="hidden" name="id" value={s.id} />
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold">{s.branches?.name}</div>
                      <div className="text-xs text-muted">Opened {formatDateTime(s.opened_at)}</div>
                    </div>
                    <Badge tone="success">Open</Badge>
                  </div>
                  <div className="text-sm text-muted">
                    Opening float: <span className="text-fg">{formatMoney(s.opening_float_minor)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="label">Counted cash (₹)</label>
                      <input name="counted" type="number" step="0.01" required className="input" />
                    </div>
                    <div className="space-y-1">
                      <label className="label">Notes</label>
                      <input name="notes" className="input" />
                    </div>
                  </div>
                  <button className="btn btn-primary w-full">Close drawer</button>
                </form>
              ))
            )}
          </div>

          <form action={openCashSession} className="card p-4 space-y-3 h-fit">
            <h3 className="font-semibold text-sm">Open a drawer</h3>
            <div className="space-y-1">
              <label className="label">Branch</label>
              <select name="branch_id" className="input" defaultValue={user.branch_id ?? (branches?.[0]?.id ?? "")}>
                {(branches ?? []).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="label">Opening float (₹)</label>
              <input name="opening_float" type="number" step="0.01" defaultValue={2000} className="input" />
            </div>
            <button className="btn btn-primary w-full">Open drawer</button>
          </form>
        </div>

        <section>
          <h2 className="font-semibold mb-3">Recent sessions</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle/50 border-b border-border text-muted">
                  <th className="text-left px-4 h-10 font-medium">Branch</th>
                  <th className="text-left px-4 h-10 font-medium">Opened</th>
                  <th className="text-left px-4 h-10 font-medium">Closed</th>
                  <th className="text-right px-4 h-10 font-medium">Expected</th>
                  <th className="text-right px-4 h-10 font-medium">Counted</th>
                  <th className="text-right px-4 h-10 font-medium">Variance</th>
                </tr>
              </thead>
              <tbody>
                {(sessions ?? []).map((s: any) => {
                  const variance = Number(s.variance_minor ?? 0);
                  return (
                    <tr key={s.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3">{s.branches?.name}</td>
                      <td className="px-4 py-3 text-muted">{formatDateTime(s.opened_at)}</td>
                      <td className="px-4 py-3 text-muted">{s.closed_at ? formatDateTime(s.closed_at) : "—"}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(s.expected_cash_minor ?? 0)}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(s.counted_cash_minor ?? 0)}</td>
                      <td className={`px-4 py-3 text-right font-medium ${variance === 0 ? "" : variance > 0 ? "text-success" : "text-danger"}`}>
                        {variance > 0 ? "+" : ""}{formatMoney(variance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
