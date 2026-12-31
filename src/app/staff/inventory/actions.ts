"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

export async function recordWaste(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const qty = Number(formData.get("quantity") ?? 0);
  if (!(qty > 0)) throw new Error("Quantity must be positive");
  const { error } = await supabase.from("stock_movements").insert({
    organization_id: user.organization_id,
    inventory_item_id: id,
    kind: "waste",
    quantity: -qty,
    reason: String(formData.get("reason") ?? "") || null,
    actor_user_id: user.id,
  });
  if (error) throw error;
  revalidatePath("/staff/inventory");
  revalidatePath("/admin/inventory");
}
