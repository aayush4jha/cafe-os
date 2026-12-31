"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

export async function createBranch(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("branches").insert({
    organization_id: user.organization_id,
    name: String(formData.get("name")),
    address: String(formData.get("address") ?? "") || null,
    phone: String(formData.get("phone") ?? "") || null,
  });
  if (error) throw error;
  revalidatePath("/admin/branches");
}

export async function createTable(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("tables").insert({
    organization_id: user.organization_id,
    branch_id: String(formData.get("branch_id")),
    name: String(formData.get("name")),
    seats: Number(formData.get("seats") ?? 2),
    area: String(formData.get("area") ?? "") || null,
  });
  if (error) throw error;
  revalidatePath("/admin/branches");
  revalidatePath("/staff/tables");
}

export async function deleteTable(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("tables").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/branches");
  revalidatePath("/staff/tables");
}

export async function createStation(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("kitchen_stations").insert({
    organization_id: user.organization_id,
    branch_id: String(formData.get("branch_id") ?? "") || null,
    name: String(formData.get("name")),
    kind: String(formData.get("kind") ?? "general"),
  });
  if (error) throw error;
  revalidatePath("/admin/branches");
  revalidatePath("/admin/menu");
}

export async function deleteStation(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("kitchen_stations").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/branches");
}
