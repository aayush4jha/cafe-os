"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChefHat, Hourglass, Play, Utensils } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/cn";
import { minutesSince } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { markReady, markServed, startTicket } from "./actions";

type Station = { id: string; name: string; kind: string };
type Ticket = {
  id: string;
  station_id: string | null;
  status: "queued" | "preparing" | "ready";
  sent_at: string;
  started_at: string | null;
  orders: {
    id: string;
    order_number: string;
    order_type: string;
    notes: string | null;
    table_id: string | null;
    tables: { name: string } | null;
    order_items: Array<{
      id: string;
      item_name_snapshot: string;
      variant_name_snapshot: string | null;
      quantity: number;
      note: string | null;
      station_id: string | null;
      order_item_addons: Array<{ name_snapshot: string; quantity: number }>;
    }>;
  };
};

const STATUS: Record<Ticket["status"], { tone: "warn" | "brand" | "success"; label: string; icon: any }> = {
  queued: { tone: "warn", label: "Queued", icon: Hourglass },
  preparing: { tone: "brand", label: "Preparing", icon: ChefHat },
  ready: { tone: "success", label: "Ready", icon: CheckCircle2 },
};

export function KdsClient({
  stations,
  initialTickets,
  initialStation,
}: {
  stations: Station[];
  initialTickets: Ticket[];
  initialStation: string | null;
}) {
  const router = useRouter();
  const [stationId, setStationId] = useState<string | null>(initialStation);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const supa = createClient();
    const ch = supa
      .channel("kds")
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_tickets" }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => router.refresh())
      .subscribe();
    return () => {
      supa.removeChannel(ch);
    };
  }, [router]);

  const visible = useMemo(() => {
    return initialTickets
      .filter((t) => (stationId ? t.station_id === stationId : true))
      .map((t) => ({
        ...t,
        items:
          t.orders?.order_items?.filter((i) => !t.station_id || i.station_id === t.station_id) ??
          t.orders?.order_items ??
          [],
      }));
  }, [initialTickets, stationId]);

  return (
    <main className="p-4">
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setStationId(null)}
          className={cn("btn h-8 px-3 text-xs", !stationId && "btn-primary")}
        >
          All stations
        </button>
        {stations.map((s) => (
          <button
            key={s.id}
            onClick={() => setStationId(s.id)}
            className={cn("btn h-8 px-3 text-xs", stationId === s.id && "btn-primary")}
          >
            {s.name}
          </button>
        ))}
        <div className="ml-auto text-xs text-muted self-center">
          {visible.length} active · auto-refreshing
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card p-16 text-center text-muted">
          <Utensils className="h-6 w-6 mx-auto mb-2" />
          No tickets right now. Looks calm out there.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {visible.map((t) => {
            const S = STATUS[t.status];
            const Icon = S.icon;
            const mins = minutesSince(t.sent_at);
            const warn = mins >= 8 && t.status !== "ready";
            void tick;
            return (
              <div
                key={t.id}
                className={cn(
                  "rounded-xl border p-4 bg-surface flex flex-col gap-3",
                  warn ? "border-warn/50" : "border-border"
                )}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{t.orders.order_number}</div>
                    <div className="text-xs text-muted capitalize">
                      {String(t.orders.order_type).replace("_", " ")}
                      {t.orders.tables?.name ? ` · Table ${t.orders.tables.name}` : ""}
                    </div>
                  </div>
                  <Badge tone={S.tone}><Icon className="h-3 w-3" /> {S.label}</Badge>
                </div>

                <ul className="space-y-1.5 text-sm">
                  {t.items.map((it) => (
                    <li key={it.id}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium">
                          {it.quantity} × {it.item_name_snapshot}
                          {it.variant_name_snapshot ? ` (${it.variant_name_snapshot})` : ""}
                        </span>
                      </div>
                      {it.order_item_addons.length > 0 && (
                        <div className="text-xs text-muted ml-4">
                          {it.order_item_addons.map((a) => `+ ${a.name_snapshot}×${a.quantity}`).join(" · ")}
                        </div>
                      )}
                      {it.note && (
                        <div className="text-xs italic text-warn ml-4">"{it.note}"</div>
                      )}
                    </li>
                  ))}
                </ul>

                {t.orders.notes && (
                  <div className="text-xs italic text-warn bg-warn/5 border border-warn/20 rounded-lg px-2 py-1.5">
                    Order note: {t.orders.notes}
                  </div>
                )}

                <div className="mt-auto flex items-center justify-between text-xs text-muted">
                  <span className={warn ? "text-warn font-medium" : ""}>
                    {mins} min since sent
                  </span>
                  <div className="flex gap-1">
                    {t.status === "queued" && (
                      <form action={startTicket}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="order_id" value={t.orders.id} />
                        <button className="btn h-7 px-2 text-xs">
                          <Play className="h-3 w-3" /> Start
                        </button>
                      </form>
                    )}
                    {t.status === "preparing" && (
                      <form action={markReady}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="order_id" value={t.orders.id} />
                        <button className="btn btn-primary h-7 px-2 text-xs">
                          <CheckCircle2 className="h-3 w-3" /> Ready
                        </button>
                      </form>
                    )}
                    {t.status === "ready" && (
                      <form action={markServed}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="order_id" value={t.orders.id} />
                        <button className="btn h-7 px-2 text-xs">Served</button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
