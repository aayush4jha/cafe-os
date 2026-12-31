import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { KdsClient } from "./kds-client";

export default async function KdsPage({ searchParams }: { searchParams: Promise<{ station?: string }> }) {
  const sp = await searchParams;
  const user = await requireStaff();
  const supabase = await createClient();

  const [stations, tickets] = await Promise.all([
    supabase.from("kitchen_stations").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase
      .from("kitchen_tickets")
      .select(
        `id, status, sent_at, started_at, ready_at, station_id,
         orders!inner(
           id, order_number, order_type, notes, table_id,
           tables(name),
           order_items(id, item_name_snapshot, variant_name_snapshot, quantity, note, station_id,
             order_item_addons(name_snapshot, quantity))
         )`
      )
      .eq("organization_id", user.organization_id!)
      .in("status", ["queued", "preparing", "ready"])
      .order("sent_at", { ascending: true }),
  ]);

  return (
    <>
      <Topbar title="Kitchen display" subtitle="Live tickets by station" />
      <KdsClient
        stations={stations.data ?? []}
        initialTickets={(tickets.data ?? []) as any}
        initialStation={sp.station ?? null}
      />
    </>
  );
}
