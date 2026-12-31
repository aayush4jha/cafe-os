import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { Topbar } from "@/components/shell/topbar";
import { formatMoney, fromMinor } from "@/lib/money";
import { createVariant, deleteVariant, toggleItemAddon, updateItem } from "../actions";

export default async function MenuItemEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAdmin();
  const supabase = await createClient();

  const [{ data: item }, cats, stations, addons, itemAddons, variants] = await Promise.all([
    supabase.from("menu_items").select("*").eq("id", id).maybeSingle(),
    supabase.from("menu_categories").select("id, name").eq("organization_id", user.organization_id!),
    supabase.from("kitchen_stations").select("id, name").eq("organization_id", user.organization_id!),
    supabase.from("menu_addons").select("id, name, price_minor").eq("organization_id", user.organization_id!),
    supabase.from("menu_item_addons").select("addon_id").eq("menu_item_id", id),
    supabase.from("menu_variants").select("*").eq("menu_item_id", id).order("sort_order"),
  ]);

  if (!item) return notFound();

  const attachedAddonIds = new Set((itemAddons.data ?? []).map((r) => r.addon_id));

  return (
    <>
      <Topbar
        title={item.name as string}
        subtitle="Item details, variants, and add-ons"
        right={
          <div className="flex items-center gap-2">
            <Link href={`/admin/menu/${item.id}/recipe`} className="btn h-9 px-3 text-sm">
              Recipe →
            </Link>
            <Link href="/admin/menu" className="btn h-9 px-3 text-sm">
              <ArrowLeft className="h-4 w-4" /> Back to menu
            </Link>
          </div>
        }
      />
      <main className="p-6 space-y-8 max-w-5xl">
        <form action={updateItem} className="card p-5 grid md:grid-cols-2 gap-4">
          <input type="hidden" name="id" value={item.id as string} />
          <div className="space-y-1">
            <label className="label" htmlFor="name">Name</label>
            <input id="name" name="name" defaultValue={item.name as string} required className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="description">Description</label>
            <input id="description" name="description" defaultValue={(item.description as string) ?? ""} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="price">Selling price (₹)</label>
            <input id="price" name="price" type="number" step="0.01" defaultValue={fromMinor(item.price_minor as number)} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="tax_percent">GST %</label>
            <input id="tax_percent" name="tax_percent" type="number" step="0.01" defaultValue={item.tax_percent as number} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="category_id">Category</label>
            <select id="category_id" name="category_id" defaultValue={(item.category_id as string) ?? ""} className="input">
              <option value="">—</option>
              {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="station_id">Kitchen station</label>
            <select id="station_id" name="station_id" defaultValue={(item.station_id as string) ?? ""} className="input">
              <option value="">—</option>
              {(stations.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="packaging_cost">Packaging cost (₹)</label>
            <input id="packaging_cost" name="packaging_cost" type="number" step="0.01" defaultValue={fromMinor(item.packaging_cost_minor as number)} className="input" />
          </div>
          <div className="space-y-1">
            <label className="label" htmlFor="sku">SKU</label>
            <input id="sku" name="sku" defaultValue={(item.sku as string) ?? ""} className="input" />
          </div>
          <div className="space-y-1 md:col-span-2">
            <label className="label" htmlFor="image_url">Image URL</label>
            <input id="image_url" name="image_url" defaultValue={(item.image_url as string) ?? ""} className="input" placeholder="https://..." />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button className="btn btn-primary">Save item</button>
          </div>
        </form>

        {/* Variants */}
        <section>
          <h2 className="font-semibold mb-3">Variants</h2>
          <div className="grid lg:grid-cols-[1fr_320px] gap-4">
            <div className="card divide-y divide-border">
              {(variants.data ?? []).length === 0 ? (
                <div className="p-6 text-sm text-muted">No variants. Add sizes like Small / Medium / Large.</div>
              ) : (
                (variants.data ?? []).map((v) => (
                  <div key={v.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="font-medium">{v.name}</div>
                      <div className="text-xs text-muted">
                        {(v.price_delta_minor as number) >= 0 ? "+" : ""}
                        {formatMoney(v.price_delta_minor as number)} vs base
                        {v.is_default ? " · default" : ""}
                      </div>
                    </div>
                    <form action={deleteVariant}>
                      <input type="hidden" name="id" value={v.id as string} />
                      <input type="hidden" name="menu_item_id" value={item.id as string} />
                      <button className="btn h-8 w-8 px-0" aria-label="Delete variant">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                ))
              )}
            </div>
            <form action={createVariant} className="card p-4 space-y-3 h-fit">
              <input type="hidden" name="menu_item_id" value={item.id as string} />
              <div className="space-y-1">
                <label className="label" htmlFor="v_name">Name</label>
                <input id="v_name" name="name" required className="input" placeholder="Large" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="v_delta">Price delta (₹)</label>
                <input id="v_delta" name="price_delta" type="number" step="0.01" defaultValue={0} className="input" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="is_default" /> Default variant
              </label>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add variant
              </button>
            </form>
          </div>
        </section>

        {/* Add-ons mapping */}
        <section>
          <h2 className="font-semibold mb-3">Available add-ons</h2>
          <div className="card divide-y divide-border">
            {(addons.data ?? []).length === 0 ? (
              <div className="p-6 text-sm text-muted">No add-ons created yet.</div>
            ) : (
              (addons.data ?? []).map((a) => {
                const attached = attachedAddonIds.has(a.id);
                return (
                  <form key={a.id} action={toggleItemAddon} className="flex items-center justify-between px-4 py-3">
                    <input type="hidden" name="menu_item_id" value={item.id as string} />
                    <input type="hidden" name="addon_id" value={a.id as string} />
                    <input type="hidden" name="attached" value={String(attached)} />
                    <div>
                      <div className="font-medium">{a.name}</div>
                      <div className="text-xs text-muted">{formatMoney(a.price_minor)}</div>
                    </div>
                    <button className={attached ? "btn btn-primary h-8 px-3 text-xs" : "btn h-8 px-3 text-xs"}>
                      {attached ? "Attached" : "Attach"}
                    </button>
                  </form>
                );
              })
            )}
          </div>
        </section>
      </main>
    </>
  );
}
