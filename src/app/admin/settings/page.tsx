import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveSettings } from "./actions";

export default async function Settings() {
  const user = await requireAdmin();
  const supabase = await createClient();
  const [{ data: org }, { data: settings }] = await Promise.all([
    supabase.from("organizations").select("*").eq("id", user.organization_id!).maybeSingle(),
    supabase.from("business_settings").select("*").eq("organization_id", user.organization_id!).maybeSingle(),
  ]);

  return (
    <>
      <Topbar title="Settings" subtitle="Your business profile, invoicing, and defaults" />
      <main className="p-6 max-w-3xl">
        <form action={saveSettings} className="card p-5 grid md:grid-cols-2 gap-4">
          <div className="space-y-1 md:col-span-2">
            <label className="label" htmlFor="name">Cafe name</label>
            <input id="name" name="name" defaultValue={org?.name ?? ""} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="currency">Currency</label>
            <input id="currency" name="currency" defaultValue={org?.currency ?? "INR"} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="timezone">Timezone</label>
            <input id="timezone" name="timezone" defaultValue={org?.timezone ?? "Asia/Kolkata"} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="gstin">GSTIN (optional)</label>
            <input id="gstin" name="gstin" defaultValue={org?.gstin ?? ""} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="invoice_prefix">Invoice prefix</label>
            <input id="invoice_prefix" name="invoice_prefix" defaultValue={settings?.invoice_prefix ?? "INV"} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="default_tax_percent">Default GST %</label>
            <input id="default_tax_percent" name="default_tax_percent" type="number" step="0.01" defaultValue={settings?.default_tax_percent ?? 5} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="tax_inclusive">Tax inclusive pricing</label>
            <select id="tax_inclusive" name="tax_inclusive" defaultValue={settings?.tax_inclusive ? "true" : "false"} className="input">
              <option value="false">No — tax added on top</option>
              <option value="true">Yes — prices include tax</option>
            </select>
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button className="btn btn-primary">Save settings</button>
          </div>
        </form>
      </main>
    </>
  );
}
