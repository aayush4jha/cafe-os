import Link from "next/link";
import { ChefHat, Plus, Tag, Trash2, Utensils } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { Topbar } from "@/components/shell/topbar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { formatMoney } from "@/lib/money";
import {
  createCategory,
  createItem,
  createAddon,
  deleteAddon,
  deleteCategory,
  deleteItem,
  toggleAvailability,
  toggleCategory,
} from "./actions";

export default async function AdminMenu() {
  const user = await requireAdmin();
  const supabase = await createClient();

  const [cats, items, addons, stations] = await Promise.all([
    supabase.from("menu_categories").select("*").order("sort_order"),
    supabase
      .from("menu_items")
      .select("*, menu_categories(name)")
      .order("created_at", { ascending: false }),
    supabase.from("menu_addons").select("*").order("name"),
    supabase.from("kitchen_stations").select("id, name").eq("organization_id", user.organization_id!),
  ]);

  return (
    <>
      <Topbar title="Menu" subtitle="Your catalogue — what's on the board and what it costs" />
      <main className="p-6 space-y-8 max-w-6xl">
        {/* Categories */}
        <section>
          <header className="flex items-center justify-between mb-3">
            <h2 className="font-semibold flex items-center gap-2"><Tag className="h-4 w-4" /> Categories</h2>
          </header>
          <div className="grid lg:grid-cols-[1fr_320px] gap-4">
            <div className="card divide-y divide-border">
              {(cats.data ?? []).length === 0 ? (
                <div className="p-6 text-sm text-muted">No categories yet. Add one on the right.</div>
              ) : (
                (cats.data ?? []).map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="font-medium">{c.name}</div>
                      <div className="text-xs text-muted">
                        {c.is_active ? "Active" : "Hidden"} · sort {c.sort_order}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <form action={toggleCategory}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="is_active" value={String(c.is_active)} />
                        <button className="btn h-8 px-3 text-xs">{c.is_active ? "Hide" : "Show"}</button>
                      </form>
                      <form action={deleteCategory}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="btn h-8 w-8 px-0" aria-label="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form action={createCategory} className="card p-4 space-y-3 h-fit">
              <div className="space-y-1">
                <label className="label" htmlFor="cat_name">New category</label>
                <input id="cat_name" name="name" required className="input" placeholder="Coffee" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="sort">Sort order</label>
                <input id="sort" name="sort_order" defaultValue={0} className="input" />
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add category
              </button>
            </form>
          </div>
        </section>

        {/* Items */}
        <section>
          <header className="flex items-center justify-between mb-3">
            <h2 className="font-semibold flex items-center gap-2"><Utensils className="h-4 w-4" /> Items</h2>
          </header>

          <div className="grid lg:grid-cols-[1fr_380px] gap-4 items-start">
            <div className="card overflow-hidden">
              {(items.data ?? []).length === 0 ? (
                <EmptyState icon={Utensils} title="No menu items yet" body="Add your first item to start taking orders." />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-subtle/50 text-muted">
                      <th className="text-left px-4 h-10 font-medium">Item</th>
                      <th className="text-left px-4 h-10 font-medium">Category</th>
                      <th className="text-right px-4 h-10 font-medium">Price</th>
                      <th className="text-right px-4 h-10 font-medium">Tax</th>
                      <th className="text-center px-4 h-10 font-medium">Status</th>
                      <th className="px-4 h-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(items.data ?? []).map((it: any) => (
                      <tr key={it.id} className="border-b border-border last:border-b-0 hover:bg-subtle/40">
                        <td className="px-4 py-3">
                          <Link href={`/admin/menu/${it.id}`} className="font-medium hover:underline">
                            {it.name}
                          </Link>
                          {it.description && (
                            <div className="text-xs text-muted truncate max-w-xs">{it.description}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted">{it.menu_categories?.name ?? "—"}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatMoney(it.price_minor)}</td>
                        <td className="px-4 py-3 text-right text-muted">{it.tax_percent}%</td>
                        <td className="px-4 py-3 text-center">
                          {it.is_available ? (
                            <Badge tone="success">Available</Badge>
                          ) : (
                            <Badge tone="warn">Unavailable</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 justify-end">
                            <form action={toggleAvailability}>
                              <input type="hidden" name="id" value={it.id} />
                              <input type="hidden" name="is_available" value={String(it.is_available)} />
                              <button className="btn h-8 px-3 text-xs">
                                {it.is_available ? "Mark out" : "Mark in"}
                              </button>
                            </form>
                            <form action={deleteItem}>
                              <input type="hidden" name="id" value={it.id} />
                              <button className="btn h-8 w-8 px-0" aria-label="Delete">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <form action={createItem} className="card p-4 space-y-3">
              <h3 className="font-semibold text-sm">New item</h3>
              <div className="space-y-1">
                <label className="label" htmlFor="it_name">Name</label>
                <input id="it_name" name="name" required className="input" placeholder="Cappuccino" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="it_desc">Description</label>
                <input id="it_desc" name="description" className="input" placeholder="Espresso + steamed milk + foam" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label" htmlFor="it_price">Price (₹)</label>
                  <input id="it_price" name="price" type="number" step="0.01" required className="input" placeholder="180" />
                </div>
                <div className="space-y-1">
                  <label className="label" htmlFor="it_tax">GST %</label>
                  <input id="it_tax" name="tax_percent" type="number" step="0.01" defaultValue={5} className="input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label" htmlFor="it_cat">Category</label>
                  <select id="it_cat" name="category_id" className="input">
                    <option value="">—</option>
                    {(cats.data ?? []).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="label" htmlFor="it_station">Station</label>
                  <select id="it_station" name="station_id" className="input">
                    <option value="">—</option>
                    {(stations.data ?? []).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="label" htmlFor="it_pack">Packaging ₹</label>
                  <input id="it_pack" name="packaging_cost" type="number" step="0.01" defaultValue={0} className="input" />
                </div>
                <div className="space-y-1">
                  <label className="label" htmlFor="it_sku">SKU</label>
                  <input id="it_sku" name="sku" className="input" />
                </div>
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add item
              </button>
            </form>
          </div>
        </section>

        {/* Addons */}
        <section>
          <header className="flex items-center justify-between mb-3">
            <h2 className="font-semibold flex items-center gap-2"><ChefHat className="h-4 w-4" /> Add-ons</h2>
          </header>
          <div className="grid lg:grid-cols-[1fr_320px] gap-4">
            <div className="card divide-y divide-border">
              {(addons.data ?? []).length === 0 ? (
                <div className="p-6 text-sm text-muted">Add-ons like "Extra shot" or "Oat milk".</div>
              ) : (
                (addons.data ?? []).map((a) => (
                  <div key={a.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="font-medium">{a.name}</div>
                      <div className="text-xs text-muted">{formatMoney(a.price_minor)}</div>
                    </div>
                    <form action={deleteAddon}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="btn h-8 w-8 px-0" aria-label="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                ))
              )}
            </div>
            <form action={createAddon} className="card p-4 space-y-3 h-fit">
              <div className="space-y-1">
                <label className="label" htmlFor="ad_name">New add-on</label>
                <input id="ad_name" name="name" required className="input" placeholder="Extra shot" />
              </div>
              <div className="space-y-1">
                <label className="label" htmlFor="ad_price">Price (₹)</label>
                <input id="ad_price" name="price" type="number" step="0.01" required className="input" placeholder="30" />
              </div>
              <button className="btn btn-primary w-full">
                <Plus className="h-4 w-4" /> Add
              </button>
            </form>
          </div>
        </section>
      </main>
    </>
  );
}
