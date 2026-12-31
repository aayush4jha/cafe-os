import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/empty";
import { createTemplate, deleteTemplate } from "./actions";

export default async function Checklists() {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data: templates } = await supabase
    .from("checklist_templates")
    .select("*, checklist_template_items(count)")
    .eq("organization_id", user.organization_id!)
    .order("created_at", { ascending: false });

  return (
    <>
      <Topbar title="Checklists" subtitle="Opening, closing, cleaning, hygiene — standardise daily routines" />
      <main className="p-6 space-y-6 max-w-5xl">
        <div className="grid lg:grid-cols-[1fr_380px] gap-4 items-start">
          <div className="card overflow-hidden">
            {(templates ?? []).length === 0 ? (
              <EmptyState icon={ClipboardCheck} title="No templates yet" body="Create a template on the right — one bullet per line." />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-subtle/50 border-b border-border text-muted">
                    <th className="text-left px-4 h-10 font-medium">Name</th>
                    <th className="text-left px-4 h-10 font-medium">Kind</th>
                    <th className="text-right px-4 h-10 font-medium">Items</th>
                    <th className="px-4 h-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {(templates ?? []).map((t: any) => (
                    <tr key={t.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 font-medium">{t.name}</td>
                      <td className="px-4 py-3"><Badge>{t.kind}</Badge></td>
                      <td className="px-4 py-3 text-right">{t.checklist_template_items?.[0]?.count ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <form action={deleteTemplate}>
                          <input type="hidden" name="id" value={t.id} />
                          <button className="btn h-8 w-8 px-0" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <form action={createTemplate} className="card p-4 space-y-3">
            <h3 className="font-semibold text-sm">New template</h3>
            <div className="space-y-1">
              <label className="label">Name</label>
              <input name="name" required className="input" placeholder="Opening checklist" />
            </div>
            <div className="space-y-1">
              <label className="label">Kind</label>
              <select name="kind" className="input">
                <option value="opening">Opening</option>
                <option value="closing">Closing</option>
                <option value="cleaning">Cleaning</option>
                <option value="hygiene">Hygiene</option>
                <option value="equipment">Equipment</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="label">Items (one per line)</label>
              <textarea name="items" className="input py-2 h-40" placeholder={"Turn on coffee machine\nCheck fridge temp\nVerify milk stock"} />
            </div>
            <button className="btn btn-primary w-full">
              <Plus className="h-4 w-4" /> Create template
            </button>
          </form>
        </div>
      </main>
    </>
  );
}
