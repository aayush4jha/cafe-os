import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/dates";
import { Clock3 } from "lucide-react";
import { punch } from "./actions";

export default async function Attendance() {
  const user = await requireStaff();
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("attendance")
    .select("*")
    .eq("organization_id", user.organization_id!)
    .eq("user_id", user.id)
    .order("at", { ascending: false })
    .limit(30);

  const last = events?.[0]?.event ?? null;
  const onBreak = last === "break_start";
  const clockedIn = last && last !== "clock_out";

  return (
    <>
      <Topbar title="My attendance" subtitle="Clock in to start your shift" />
      <main className="p-6 max-w-3xl space-y-6">
        <div className="card p-6 flex items-center gap-6">
          <div className="h-14 w-14 rounded-2xl bg-brand/10 text-brand grid place-items-center">
            <Clock3 className="h-7 w-7" />
          </div>
          <div className="flex-1">
            <div className="font-semibold">{clockedIn ? (onBreak ? "On a break" : "On the clock") : "Not clocked in"}</div>
            <div className="text-sm text-muted">
              {events?.[0] ? `Last event: ${events[0].event.replace("_", " ")} · ${formatDateTime(events[0].at)}` : "No activity yet today"}
            </div>
          </div>
          <div className="flex gap-2">
            {!clockedIn && (
              <form action={punch}>
                <input type="hidden" name="event" value="clock_in" />
                <button className="btn btn-primary">Clock in</button>
              </form>
            )}
            {clockedIn && !onBreak && (
              <>
                <form action={punch}>
                  <input type="hidden" name="event" value="break_start" />
                  <button className="btn">Start break</button>
                </form>
                <form action={punch}>
                  <input type="hidden" name="event" value="clock_out" />
                  <button className="btn">Clock out</button>
                </form>
              </>
            )}
            {clockedIn && onBreak && (
              <form action={punch}>
                <input type="hidden" name="event" value="break_end" />
                <button className="btn btn-primary">End break</button>
              </form>
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="h-11 px-5 flex items-center border-b border-border">
            <h3 className="font-semibold">Recent activity</h3>
          </div>
          <table className="w-full text-sm">
            <tbody>
              {(events ?? []).map((e: any) => (
                <tr key={e.id} className="border-b border-border last:border-b-0">
                  <td className="px-5 py-3"><Badge>{e.event.replace("_", " ")}</Badge></td>
                  <td className="px-5 py-3 text-muted">{formatDateTime(e.at)}</td>
                </tr>
              ))}
              {(events ?? []).length === 0 && (
                <tr><td className="px-5 py-6 text-sm text-muted">No events yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
