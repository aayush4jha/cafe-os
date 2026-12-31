"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

export async function saveSettings(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();

  const { error: orgErr } = await supabase
    .from("organizations")
    .update({
      name: String(formData.get("name")),
      currency: String(formData.get("currency") ?? "INR"),
      timezone: String(formData.get("timezone") ?? "Asia/Kolkata"),
      gstin: String(formData.get("gstin") ?? "") || null,
    })
    .eq("id", user.organization_id!);
  if (orgErr) throw orgErr;

  const { error: setErr } = await supabase
    .from("business_settings")
    .update({
      invoice_prefix: String(formData.get("invoice_prefix") ?? "INV"),
      default_tax_percent: Number(formData.get("default_tax_percent") ?? 5),
      tax_inclusive: String(formData.get("tax_inclusive")) === "true",
    })
    .eq("organization_id", user.organization_id!);
  if (setErr) throw setErr;

  revalidatePath("/admin/settings");
}
