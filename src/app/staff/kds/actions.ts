"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

export async function startTicket(formData: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const orderId = String(formData.get("order_id"));
  const { error } = await supabase
    .from("kitchen_tickets")
    .update({ status: "preparing", started_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  await supabase.from("orders").update({ status: "preparing" }).eq("id", orderId);
  revalidatePath("/staff/kds");
}

export async function markReady(formData: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const orderId = String(formData.get("order_id"));
  const { error } = await supabase
    .from("kitchen_tickets")
    .update({ status: "ready", ready_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;

  // If every ticket for this order is now ready or served, bump order status.
  const { data: tix } = await supabase
    .from("kitchen_tickets")
    .select("status")
    .eq("order_id", orderId);
  const allDone = (tix ?? []).every((t) => t.status === "ready" || t.status === "served");
  if (allDone) {
    await supabase.from("orders").update({ status: "ready" }).eq("id", orderId);
  }
  revalidatePath("/staff/kds");
  revalidatePath(`/staff/orders/${orderId}`);
}

export async function markServed(formData: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const orderId = String(formData.get("order_id"));
  const { error } = await supabase
    .from("kitchen_tickets")
    .update({ status: "served", served_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  await supabase.from("orders").update({ status: "served" }).eq("id", orderId);
  revalidatePath("/staff/kds");
  revalidatePath(`/staff/orders/${orderId}`);
}
