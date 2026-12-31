"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

export async function addEmployee(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("employees").insert({
    organization_id: user.organization_id,
    branch_id: String(formData.get("branch_id") ?? "") || null,
    full_name: String(formData.get("full_name")),
    email: String(formData.get("email") ?? "") || null,
    phone: String(formData.get("phone") ?? "") || null,
    role: String(formData.get("role") ?? "cashier"),
    status: "active",
    joined_at: new Date().toISOString().slice(0, 10),
  });
  if (error) throw error;
  revalidatePath("/admin/employees");
}

export async function updateEmployeeRole(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("employees")
    .update({ role: String(formData.get("role")) })
    .eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/employees");
}

export async function deleteEmployee(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("employees").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/employees");
}
