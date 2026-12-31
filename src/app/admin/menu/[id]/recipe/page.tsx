import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Topbar } from "@/components/shell/topbar";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/money";
import { createRecipeIngredient, deleteRecipeIngredient } from "@/app/admin/inventory/actions";
import { Badge } from "@/components/ui/badge";

const UNITS = ["g", "kg", "ml", "l", "unit", "piece", "pack", "bottle", "slice", "box"];

export default async function MenuRecipe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAdmin();
  const supabase = await createClient();

  const [{ data: item }, { data: variants }, { data: inventory }, { data: recipes }] = await Promise.all([
    supabase.from("menu_items").select("*").eq("id", id).maybeSingle(),
    supabase.from("menu_variants").select("*").eq("menu_item_id", id),
    supabase.from("inventory_items").select("id, name, unit, unit_cost_minor").eq("organization_id", user.organization_id!).order("name"),
    supabase
      .from("recipes")
      .select("id, variant_id, recipe_ingredients(id, quantity, unit, is_optional, inventory_items(id, name, unit_cost_minor, unit))")
      .eq("menu_item_id", id),
  ]);
  if (!item) return notFound();

  // Group recipes by variant key
  const byVariant = new Map<string, any>();
  for (const r of recipes ?? []) {
    byVariant.set((r.variant_id as string | null) ?? "base", r);
  }
  const sections = [
    { variantId: null as string | null, label: "Base recipe" },
    ...(variants ?? []).map((v: any) => ({ variantId: v.id as string, label: `Variant: ${v.name}` })),
  ];

  const totalCost = (ings: any[]) =>
    (ings ?? []).reduce((s, ri) => s + Number(ri.quantity) * Number(ri.inventory_items?.unit_cost_minor ?? 0), 0);

  return (
    <>
      <Topbar
        title={`Recipe — ${item.name}`}
        subtitle="Ingredients consumed per unit sold"
        right={
          <Link href={`/admin/menu/${id}`} className="btn h-9 px-3 text-sm">
            <ArrowLeft className="h-4 w-4" /> Back to item
          </Link>
        }
      />
      <main className="p-6 space-y-6 max-w-5xl">
        {sections.map(({ variantId, label }) => {
          const r = byVariant.get(variantId ?? "base");
          const ings = r?.recipe_ingredients ?? [];
          return (
            <section key={variantId ?? "base"} className="space-y-3">
              <header className="flex items-center justify-between">
                <h2 className="font-semibold">{label}</h2>
                {ings.length > 0 && <Badge>Recipe cost: {formatMoney(totalCost(ings))}</Badge>}
              </header>
              <div className="grid lg:grid-cols-[1fr_360px] gap-4 items-start">
                <div className="card overflow-hidden">
                  {ings.length === 0 ? (
                    <div className="p-6 text-sm text-muted">No ingredients yet.</div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-subtle/50 border-b border-border text-muted">
                          <th className="text-left px-4 h-9 font-medium">Ingredient</th>
                          <th className="text-right px-4 h-9 font-medium">Qty</th>
                          <th className="text-right px-4 h-9 font-medium">Cost</th>
                          <th className="px-4 h-9"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {ings.map((ri: any) => (
                          <tr key={ri.id} className="border-b border-border last:border-b-0">
                            <td className="px-4 py-2">{ri.inventory_items?.name}</td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {ri.quantity} <span className="text-muted">{ri.unit}</span>
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {formatMoney(Number(ri.quantity) * Number(ri.inventory_items?.unit_cost_minor ?? 0))}
                            </td>
                            <td className="px-4 py-2 text-right">
                              <form action={deleteRecipeIngredient}>
                                <input type="hidden" name="id" value={ri.id} />
                                <input type="hidden" name="menu_item_id" value={item.id as string} />
                                <button className="btn h-8 w-8 px-0" aria-label="Delete">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </form>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <form action={createRecipeIngredient} className="card p-4 space-y-3">
                  <input type="hidden" name="menu_item_id" value={item.id as string} />
                  {variantId && <input type="hidden" name="variant_id" value={variantId} />}
                  <div className="space-y-1">
                    <label className="label">Ingredient</label>
                    <select name="inventory_item_id" className="input" required>
                      <option value="">Select ingredient…</option>
                      {(inventory ?? []).map((i: any) => (
                        <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-[1fr_96px] gap-2">
                    <div className="space-y-1">
                      <label className="label">Quantity</label>
                      <input name="quantity" type="number" step="0.001" required className="input" />
                    </div>
                    <div className="space-y-1">
                      <label className="label">Unit</label>
                      <select name="unit" className="input">
                        {UNITS.map((u) => <option key={u}>{u}</option>)}
                      </select>
                    </div>
                  </div>
                  <button className="btn btn-primary w-full">
                    <Plus className="h-4 w-4" /> Add ingredient
                  </button>
                </form>
              </div>
            </section>
          );
        })}
      </main>
    </>
  );
}
