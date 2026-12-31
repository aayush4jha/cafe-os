"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { toMinor } from "@/lib/money";

export async function createExpenseCategory(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("expense_categories").insert({
    organization_id: user.organization_id,
    name: String(formData.get("name")),
  });
  if (error) throw error;
  revalidatePath("/admin/expenses");
}

export async function createExpense(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({
    organization_id: user.organization_id,
    category_id: String(formData.get("category_id") ?? "") || null,
    category_name: String(formData.get("category_name") ?? "") || null,
    description: String(formData.get("description") ?? "") || null,
    vendor: String(formData.get("vendor") ?? "") || null,
    amount_minor: toMinor(String(formData.get("amount") ?? "0")),
    payment_method: String(formData.get("payment_method") ?? "cash"),
    invoice_number: String(formData.get("invoice_number") ?? "") || null,
    occurred_on: String(formData.get("occurred_on") ?? new Date().toISOString().slice(0, 10)),
    status: "approved",
    created_by: user.id,
    approved_by: user.id,
    approved_at: new Date().toISOString(),
  });
  if (error) throw error;
  revalidatePath("/admin/expenses");
}

export async function deleteExpense(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/expenses");
}
