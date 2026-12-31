"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

export async function punch(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const event = String(formData.get("event")) as "clock_in" | "clock_out" | "break_start" | "break_end";
  const { error } = await supabase.from("attendance").insert({
    organization_id: user.organization_id,
    user_id: user.id,
    event,
  });
  if (error) throw error;
  revalidatePath("/staff/attendance");
}
