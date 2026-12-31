"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { toMinor } from "@/lib/money";

export async function openCashSession(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const branchId = String(formData.get("branch_id") ?? user.branch_id ?? "");
  const opening = toMinor(String(formData.get("opening_float") ?? "0"));

  const { error } = await supabase.from("cash_sessions").insert({
    organization_id: user.organization_id,
    branch_id: branchId,
    opened_by: user.id,
    opening_float_minor: opening,
  });
  if (error) throw error;
  revalidatePath("/staff/cash");
}

export async function closeCashSession(formData: FormData) {
  await requireStaff();
  const admin = createServiceClient();
  const id = String(formData.get("id"));
  const counted = toMinor(String(formData.get("counted") ?? "0"));
  const notes = String(formData.get("notes") ?? "") || null;
  const { error } = await admin.rpc("close_cash_session", {
    p_session: id,
    p_counted: counted,
    p_notes: notes,
  });
  if (error) throw error;
  revalidatePath("/staff/cash");
  revalidatePath("/admin/reports");
}
