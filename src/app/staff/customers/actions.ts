"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

export async function upsertCustomer(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const phone = String(formData.get("phone") ?? "") || null;
  const name = String(formData.get("name") ?? "");
  const email = String(formData.get("email") ?? "") || null;

  if (phone) {
    const { data: existing } = await supabase
      .from("customers")
      .select("id")
      .eq("organization_id", user.organization_id!)
      .eq("phone", phone)
      .maybeSingle();
    if (existing) {
      await supabase.from("customers").update({ name, email }).eq("id", existing.id);
    } else {
      await supabase.from("customers").insert({
        organization_id: user.organization_id,
        name,
        phone,
        email,
      });
    }
  } else {
    await supabase.from("customers").insert({
      organization_id: user.organization_id,
      name,
      email,
    });
  }
  revalidatePath("/staff/customers");
}
