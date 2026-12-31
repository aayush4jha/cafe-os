"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { toMinor } from "@/lib/money";

export async function createInventoryItem(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("inventory_items").insert({
    organization_id: user.organization_id,
    name: String(formData.get("name")),
    sku: String(formData.get("sku") ?? "") || null,
    unit: String(formData.get("unit") ?? "unit"),
    storage_location: String(formData.get("storage_location") ?? "") || null,
    min_stock: Number(formData.get("min_stock") ?? 0),
    reorder_level: Number(formData.get("reorder_level") ?? 0),
    unit_cost_minor: toMinor(String(formData.get("unit_cost") ?? "0")),
    supplier_id: String(formData.get("supplier_id") ?? "") || null,
  });
  if (error) throw error;
  revalidatePath("/admin/inventory");
}

export async function deleteInventoryItem(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("inventory_items").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/inventory");
}

export async function adjustStock(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const itemId = String(formData.get("inventory_item_id"));
  const kind = String(formData.get("kind")) as
    | "receipt" | "waste" | "damage" | "expiry" | "adjustment";
  let qty = Number(formData.get("quantity") ?? 0);
  if (!(qty > 0)) throw new Error("Quantity must be positive");
  // Outgoing kinds are negative
  if (["waste", "damage", "expiry"].includes(kind)) qty = -qty;
  if (kind === "adjustment") {
    const sign = String(formData.get("sign") ?? "+");
    if (sign === "-") qty = -Math.abs(qty);
  }

  const { error } = await supabase.from("stock_movements").insert({
    organization_id: user.organization_id,
    inventory_item_id: itemId,
    kind,
    quantity: qty,
    unit_cost_minor: formData.get("unit_cost") ? toMinor(String(formData.get("unit_cost"))) : null,
    reason: String(formData.get("reason") ?? "") || null,
    actor_user_id: user.id,
  });
  if (error) throw error;
  revalidatePath("/admin/inventory");
  revalidatePath(`/admin/inventory/${itemId}`);
}

export async function createRecipeIngredient(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const menuItemId = String(formData.get("menu_item_id"));
  const variantId = String(formData.get("variant_id") ?? "") || null;
  const ingredientId = String(formData.get("inventory_item_id"));
  const qty = Number(formData.get("quantity") ?? 0);
  const unit = String(formData.get("unit") ?? "unit");
  if (!(qty > 0)) throw new Error("Quantity must be positive");

  // find or create recipe for this (menu item, variant) pair
  let { data: recipe } = await supabase
    .from("recipes")
    .select("id")
    .eq("menu_item_id", menuItemId)
    .is("variant_id", variantId ? undefined : null as any)
    .maybeSingle();
  if (variantId) {
    const r = await supabase
      .from("recipes")
      .select("id")
      .eq("menu_item_id", menuItemId)
      .eq("variant_id", variantId)
      .maybeSingle();
    recipe = r.data ?? null;
  }

  if (!recipe) {
    const ins = await supabase
      .from("recipes")
      .insert({ menu_item_id: menuItemId, variant_id: variantId })
      .select("id")
      .single();
    if (ins.error) throw ins.error;
    recipe = ins.data;
  }

  const { error } = await supabase.from("recipe_ingredients").insert({
    recipe_id: recipe!.id,
    inventory_item_id: ingredientId,
    quantity: qty,
    unit,
  });
  if (error) throw error;
  revalidatePath(`/admin/menu/${menuItemId}/recipe`);
}

export async function deleteRecipeIngredient(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const menuItemId = String(formData.get("menu_item_id"));
  const { error } = await supabase.from("recipe_ingredients").delete().eq("id", id);
  if (error) throw error;
  revalidatePath(`/admin/menu/${menuItemId}/recipe`);
}
