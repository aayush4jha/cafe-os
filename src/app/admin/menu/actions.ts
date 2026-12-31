"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { toMinor } from "@/lib/money";

export async function createCategory(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");
  const { error } = await supabase.from("menu_categories").insert({
    organization_id: user.organization_id,
    name,
    sort_order: Number(formData.get("sort_order") ?? 0),
  });
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function toggleCategory(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const active = String(formData.get("is_active")) === "true";
  const { error } = await supabase.from("menu_categories").update({ is_active: !active }).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function deleteCategory(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("menu_categories").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function createItem(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");

  const { error } = await supabase.from("menu_items").insert({
    organization_id: user.organization_id,
    name,
    description: String(formData.get("description") ?? "") || null,
    category_id: String(formData.get("category_id") ?? "") || null,
    station_id: String(formData.get("station_id") ?? "") || null,
    price_minor: toMinor(String(formData.get("price") ?? "0")),
    tax_percent: Number(formData.get("tax_percent") ?? 5),
    packaging_cost_minor: toMinor(String(formData.get("packaging_cost") ?? "0")),
    sku: String(formData.get("sku") ?? "") || null,
    image_url: String(formData.get("image_url") ?? "") || null,
    is_available: true,
  });
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function updateItem(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("menu_items")
    .update({
      name: String(formData.get("name")),
      description: String(formData.get("description") ?? "") || null,
      category_id: String(formData.get("category_id") ?? "") || null,
      station_id: String(formData.get("station_id") ?? "") || null,
      price_minor: toMinor(String(formData.get("price") ?? "0")),
      tax_percent: Number(formData.get("tax_percent") ?? 5),
      packaging_cost_minor: toMinor(String(formData.get("packaging_cost") ?? "0")),
      sku: String(formData.get("sku") ?? "") || null,
      image_url: String(formData.get("image_url") ?? "") || null,
    })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/menu");
  revalidatePath(`/admin/menu/${id}`);
}

export async function toggleAvailability(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const current = String(formData.get("is_available")) === "true";
  const { error } = await supabase.from("menu_items").update({ is_available: !current }).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function deleteItem(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("menu_items").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function createVariant(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("menu_variants").insert({
    menu_item_id: String(formData.get("menu_item_id")),
    name: String(formData.get("name")),
    price_delta_minor: toMinor(String(formData.get("price_delta") ?? "0")),
    is_default: String(formData.get("is_default")) === "on",
  });
  if (error) throw error;
  revalidatePath(`/admin/menu/${formData.get("menu_item_id")}`);
}

export async function deleteVariant(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const itemId = String(formData.get("menu_item_id"));
  const { error } = await supabase.from("menu_variants").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath(`/admin/menu/${itemId}`);
}

export async function createAddon(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("menu_addons").insert({
    organization_id: user.organization_id,
    name: String(formData.get("name")),
    price_minor: toMinor(String(formData.get("price") ?? "0")),
  });
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function deleteAddon(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("menu_addons").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/menu");
}

export async function toggleItemAddon(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const menuItemId = String(formData.get("menu_item_id"));
  const addonId = String(formData.get("addon_id"));
  const attached = String(formData.get("attached")) === "true";

  if (attached) {
    const { error } = await supabase
      .from("menu_item_addons")
      .delete()
      .eq("menu_item_id", menuItemId)
      .eq("addon_id", addonId);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("menu_item_addons")
      .insert({ menu_item_id: menuItemId, addon_id: addonId });
    if (error) throw error;
  }
  revalidatePath(`/admin/menu/${menuItemId}`);
}
