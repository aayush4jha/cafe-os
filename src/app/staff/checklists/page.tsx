import { Topbar } from "@/components/shell/topbar";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { CheckCircle2, ClipboardList, Play } from "lucide-react";
import { formatDateTime } from "@/lib/dates";
import { completeRun, startRun, toggleRunItem } from "./actions";

export default async function StaffChecklists() {
  const user = await requireStaff();
  const supabase = await createClient();

  const [{ data: templates }, { data: runs }] = await Promise.all([
    supabase
      .from("checklist_templates")
      .select("*")
      .eq("organization_id", user.organization_id!)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("checklist_runs")
      .select(`id, run_on, completed_at, template:checklist_templates(name, kind),
               items:checklist_run_items(id, label, done, done_at)`)
      .eq("organization_id", user.organization_id!)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const open = (runs ?? []).filter((r: any) => !r.completed_at);
  const done = (runs ?? []).filter((r: any) => r.completed_at);

  return (
    <>
      <Topbar title="Checklists" subtitle="Daily routines and hygiene" />
      <main className="p-6 space-y-6 max-w-5xl">
        <section>
          <h2 className="font-semibold mb-3">Start a new checklist</h2>
          {(templates ?? []).length === 0 ? (
            <EmptyState icon={ClipboardList} title="No checklists yet" body="Ask admin to create one under Admin → Checklists." />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(templates ?? []).map((t: any) => (
                <form action={startRun} key={t.id} className="card p-4">
                  <input type="hidden" name="template_id" value={t.id} />
                  <div className="font-medium">{t.name}</div>
                  <div className="text-xs text-muted capitalize mb-3">{t.kind}</div>
                  <button className="btn btn-primary w-full h-9 text-sm">
                    <Play className="h-4 w-4" /> Start
                  </button>
                </form>
              ))}
            </div>
          )}
        </section>

        {open.length > 0 && (
          <section>
            <h2 className="font-semibold mb-3">In progress</h2>
            <div className="space-y-4">
              {open.map((r: any) => {
                const total = r.items.length;
                const complete = r.items.filter((i: any) => i.done).length;
                return (
                  <div key={r.id} className="card p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold">{r.template.name}</div>
                        <div className="text-xs text-muted">{complete}/{total} complete</div>
                      </div>
                      <form action={completeRun}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="btn h-8 px-3 text-xs" disabled={complete < total}>
                          <CheckCircle2 className="h-3 w-3" /> Finish
                        </button>
                      </form>
                    </div>
                    <ul className="mt-4 space-y-1">
                      {r.items.map((i: any) => (
                        <li key={i.id} className="flex items-center gap-2 text-sm">
                          <form action={toggleRunItem} className="flex items-center gap-2 flex-1">
                            <input type="hidden" name="id" value={i.id} />
                            <input type="hidden" name="done" value={String(i.done)} />
                            <button
                              type="submit"
                              aria-label="Toggle"
                              className={`h-5 w-5 rounded-md border grid place-items-center ${i.done ? "bg-brand text-brand-fg border-brand" : "border-border"}`}
                            >
                              {i.done && <CheckCircle2 className="h-4 w-4" />}
                            </button>
                            <span className={i.done ? "line-through text-muted" : ""}>{i.label}</span>
                          </form>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {done.length > 0 && (
          <section>
            <h2 className="font-semibold mb-3">Recently completed</h2>
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {done.map((r: any) => (
                    <tr key={r.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{r.template.name}</td>
                      <td className="px-4 py-3 text-muted">{r.items.length} items</td>
                      <td className="px-4 py-3 text-muted text-right">{formatDateTime(r.completed_at)}</td>
                      <td className="px-4 py-3 text-right"><Badge tone="success">Done</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
