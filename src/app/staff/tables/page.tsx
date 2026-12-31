import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/empty";
import { formatMoney } from "@/lib/money";
import { minutesSince } from "@/lib/dates";
import { setTableStatus } from "./actions";
import { TablesLive } from "./tables-live";

const STATUS_COLOR: Record<string, string> = {
  available: "border-success/40 bg-success/5",
  occupied: "border-warn/40 bg-warn/5",
  reserved: "border-blue-500/40 bg-blue-500/5",
  cleaning: "border-border bg-subtle/60",
  blocked: "border-danger/40 bg-danger/5",
};

export default async function TablesFloor() {
  const user = await requireStaff();
  const supabase = await createClient();

  const [tables, orders] = await Promise.all([
    supabase.from("tables").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase
      .from("orders")
      .select("id, order_number, table_id, total_minor, status, created_at")
      .eq("organization_id", user.organization_id!)
      .in("status", ["draft", "confirmed", "sent_to_kitchen", "preparing", "ready", "served"]),
  ]);

  const byTable = new Map<string, any>();
  for (const o of orders.data ?? []) {
    if (o.table_id) byTable.set(o.table_id as string, o);
  }

  return (
    <>
      <Topbar title="Tables" subtitle="Live floor plan — tap a table to manage" />
      <TablesLive />
      <main className="p-6">
        {(tables.data ?? []).length === 0 ? (
          <EmptyState
            icon={LayoutGrid}
            title="No tables configured"
            body="Ask your manager to add tables under Admin → Branches & tables."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {(tables.data ?? []).map((t: any) => {
              const live = byTable.get(t.id);
              return (
                <div
                  key={t.id}
                  className={`rounded-xl border p-4 ${STATUS_COLOR[t.status] ?? "border-border"}`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-lg">{t.name}</div>
                      <div className="text-xs text-muted capitalize">{t.area ?? ""} · {t.seats} seats</div>
                    </div>
                    <span className="text-[10px] uppercase font-semibold tracking-wide text-muted">{t.status}</span>
                  </div>

                  {live ? (
                    <div className="mt-3 pt-3 border-t border-border/70 text-sm">
                      <Link href={`/staff/orders/${live.id}`} className="font-medium hover:underline">
                        {live.order_number}
                      </Link>
                      <div className="text-xs text-muted">
                        {minutesSince(live.created_at)} min · {formatMoney(live.total_minor)}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 pt-3 border-t border-border/70">
                      <Link href={`/staff/pos`} className="text-xs text-brand font-medium hover:underline">
                        Start order →
                      </Link>
                    </div>
                  )}

                  <form action={setTableStatus} className="mt-3 flex gap-1">
                    <input type="hidden" name="id" value={t.id} />
                    <select name="status" defaultValue={t.status} className="input h-8 text-xs flex-1">
                      <option value="available">Available</option>
                      <option value="occupied">Occupied</option>
                      <option value="reserved">Reserved</option>
                      <option value="cleaning">Cleaning</option>
                      <option value="blocked">Blocked</option>
                    </select>
                    <button className="btn h-8 px-2 text-xs">Set</button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
