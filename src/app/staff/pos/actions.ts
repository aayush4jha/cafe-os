"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

type CartAddon = { addon_id: string; name: string; price_minor: number; quantity: number };
type CartLine = {
  menu_item_id: string;
  variant_id: string | null;
  variant_name: string | null;
  name: string;
  unit_price_minor: number;
  tax_percent: number;
  station_id: string | null;
  packaging_cost_minor: number;
  quantity: number;
  note: string;
  addons: CartAddon[];
};

type CreateOrderInput = {
  branch_id: string;
  order_type: "dine_in" | "takeaway" | "pickup" | "delivery";
  table_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  notes: string | null;
  discount_minor: number;
  lines: CartLine[];
  send_to_kitchen: boolean;
};

export type PosActionResult =
  | { ok: true; orderId: string; orderNumber: string }
  | { ok: false; error: string };

export async function createPosOrder(input: CreateOrderInput): Promise<PosActionResult> {
  const user = await requireStaff();
  if (!user.organization_id) return { ok: false, error: "No organization" };
  if (!input.lines.length) return { ok: false, error: "Cart is empty" };

  const supabase = await createClient();

  const { data: numRow, error: numErr } = await supabase.rpc("next_order_number", {
    p_org: user.organization_id,
  });
  if (numErr || !numRow) return { ok: false, error: numErr?.message ?? "Could not allocate order number" };
  const orderNumber = String(numRow);

  let subtotal = 0;
  let tax = 0;

  type LineRow = {
    menu_item_id: string;
    variant_id: string | null;
    station_id: string | null;
    item_name_snapshot: string;
    variant_name_snapshot: string | null;
    unit_price_minor: number;
    tax_percent_snapshot: number;
    quantity: number;
    addon_total_minor: number;
    line_subtotal_minor: number;
    discount_minor: number;
    tax_minor: number;
    line_total_minor: number;
    packaging_cost_minor: number;
    note: string | null;
    _addons: CartAddon[];
  };

  const lineRows: LineRow[] = input.lines.map((l) => {
    const addonTotal = l.addons.reduce((s, a) => s + a.price_minor * a.quantity, 0);
    const lineSubtotal = (l.unit_price_minor + addonTotal) * l.quantity;
    const lineTax = Math.round((lineSubtotal * l.tax_percent) / 100);
    subtotal += lineSubtotal;
    tax += lineTax;
    return {
      menu_item_id: l.menu_item_id,
      variant_id: l.variant_id,
      station_id: l.station_id,
      item_name_snapshot: l.name,
      variant_name_snapshot: l.variant_name,
      unit_price_minor: l.unit_price_minor,
      tax_percent_snapshot: l.tax_percent,
      quantity: l.quantity,
      addon_total_minor: addonTotal,
      line_subtotal_minor: lineSubtotal,
      discount_minor: 0,
      tax_minor: lineTax,
      line_total_minor: lineSubtotal + lineTax,
      packaging_cost_minor: l.packaging_cost_minor * l.quantity,
      note: l.note || null,
      _addons: l.addons,
    };
  });

  const discount = Math.max(0, Math.min(input.discount_minor, subtotal));
  const total = subtotal + tax - discount;

  const status = input.send_to_kitchen ? "sent_to_kitchen" : "confirmed";

  const { data: orderIns, error: orderErr } = await supabase
    .from("orders")
    .insert({
      organization_id: user.organization_id,
      branch_id: input.branch_id,
      order_number: orderNumber,
      order_type: input.order_type,
      status,
      table_id: input.table_id,
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      notes: input.notes,
      subtotal_minor: subtotal,
      discount_minor: discount,
      tax_minor: tax,
      total_minor: total,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (orderErr || !orderIns) return { ok: false, error: orderErr?.message ?? "Could not create order" };
  const orderId = orderIns.id as string;

  const itemsPayload = lineRows.map(({ _addons: _ignored, ...rest }) => ({
    ...rest,
    order_id: orderId,
  }));

  const { data: itemRows, error: itemErr } = await supabase
    .from("order_items")
    .insert(itemsPayload)
    .select("id");
  if (itemErr) return { ok: false, error: itemErr.message };

  // Add-on rows
  const addonsPayload: Array<Record<string, unknown>> = [];
  (itemRows ?? []).forEach((row, i) => {
    for (const a of lineRows[i]._addons) {
      addonsPayload.push({
        order_item_id: row.id,
        addon_id: a.addon_id,
        name_snapshot: a.name,
        price_minor: a.price_minor,
        quantity: a.quantity,
      });
    }
  });
  if (addonsPayload.length) {
    const { error } = await supabase.from("order_item_addons").insert(addonsPayload);
    if (error) return { ok: false, error: error.message };
  }

  // Kitchen tickets, one per station used
  const stations = new Set<string>();
  lineRows.forEach((l) => l.station_id && stations.add(l.station_id));
  if (input.send_to_kitchen) {
    const ticketRows = Array.from(stations).map((sid) => ({
      organization_id: user.organization_id,
      branch_id: input.branch_id,
      order_id: orderId,
      station_id: sid,
    }));
    // A ticket row with no station when nothing routed anywhere, so KDS still sees it
    if (ticketRows.length === 0) {
      ticketRows.push({
        organization_id: user.organization_id,
        branch_id: input.branch_id,
        order_id: orderId,
        station_id: null as unknown as string,
      });
    }
    const { error } = await supabase.from("kitchen_tickets").insert(ticketRows);
    if (error) return { ok: false, error: error.message };
  }

  // Occupy table
  if (input.table_id) {
    await supabase.from("tables").update({ status: "occupied" }).eq("id", input.table_id);
  }

  revalidatePath("/staff");
  revalidatePath("/staff/pos");
  revalidatePath("/staff/tables");
  revalidatePath("/staff/kds");
  revalidatePath("/admin");

  return { ok: true, orderId, orderNumber };
}

export async function recordPayment(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const orderId = String(formData.get("order_id"));
  const amount = Number(formData.get("amount") ?? 0);
  const method = String(formData.get("method") ?? "cash") as
    | "cash" | "upi" | "card" | "wallet" | "other";
  const reference = String(formData.get("reference") ?? "") || null;

  if (!(amount > 0)) throw new Error("Amount must be positive");
  const { error } = await supabase.from("payments").insert({
    organization_id: user.organization_id,
    order_id: orderId,
    method,
    amount_minor: Math.round(amount * 100),
    reference,
    created_by: user.id,
  });
  if (error) throw error;

  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath("/staff/pos");
  revalidatePath("/admin/orders");
}

export async function completeOrder(formData: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const orderId = String(formData.get("order_id"));
  const { data: ord } = await supabase.from("orders").select("table_id, status").eq("id", orderId).maybeSingle();

  const { error } = await supabase
    .from("orders")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", orderId);
  if (error) throw error;

  if (ord?.table_id) {
    await supabase.from("tables").update({ status: "cleaning" }).eq("id", ord.table_id as string);
  }

  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath("/staff/tables");
  revalidatePath("/staff/kds");
}

export async function cancelOrder(formData: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const orderId = String(formData.get("order_id"));
  const reason = String(formData.get("reason") ?? "") || null;

  const { data: ord } = await supabase.from("orders").select("table_id").eq("id", orderId).maybeSingle();
  const { error } = await supabase
    .from("orders")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancel_reason: reason,
    })
    .eq("id", orderId);
  if (error) throw error;

  if (ord?.table_id) {
    await supabase.from("tables").update({ status: "available" }).eq("id", ord.table_id as string);
  }

  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath("/staff/tables");
  revalidatePath("/staff/kds");
}
