"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { toMinor } from "@/lib/money";

export async function createSupplier(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").insert({
    organization_id: user.organization_id,
    name: String(formData.get("name")),
    contact_person: String(formData.get("contact_person") ?? "") || null,
    phone: String(formData.get("phone") ?? "") || null,
    email: String(formData.get("email") ?? "") || null,
    address: String(formData.get("address") ?? "") || null,
    gstin: String(formData.get("gstin") ?? "") || null,
  });
  if (error) throw error;
  revalidatePath("/admin/suppliers");
}

export async function deleteSupplier(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/suppliers");
}

type PoLine = { inventory_item_id: string; quantity: number; unit: string; unit_price: number };

export async function createPurchaseOrder(input: {
  supplier_id: string;
  expected_on: string | null;
  notes: string | null;
  lines: PoLine[];
}) {
  const user = await requireAdmin();
  if (!input.lines.length) return { ok: false as const, error: "Add at least one line" };
  const supabase = await createClient();

  const { data: numberRow, error: numErr } = await supabase.rpc("next_po_number", { p_org: user.organization_id });
  if (numErr) return { ok: false as const, error: numErr.message };

  let total = 0;
  const linesPayload = input.lines.map((l) => {
    const unitPriceMinor = toMinor(String(l.unit_price));
    const lineTotal = Math.round(l.quantity * unitPriceMinor);
    total += lineTotal;
    return {
      inventory_item_id: l.inventory_item_id,
      quantity: l.quantity,
      unit: l.unit as any,
      unit_price_minor: unitPriceMinor,
      total_minor: lineTotal,
    };
  });

  const { data: po, error: poErr } = await supabase
    .from("purchase_orders")
    .insert({
      organization_id: user.organization_id,
      supplier_id: input.supplier_id,
      po_number: String(numberRow),
      status: "sent",
      expected_on: input.expected_on,
      notes: input.notes,
      total_minor: total,
      created_by: user.id,
      approved_by: user.id,
      approved_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (poErr || !po) return { ok: false as const, error: poErr?.message ?? "Could not create PO" };

  const { error: itemsErr } = await supabase
    .from("purchase_order_items")
    .insert(linesPayload.map((l) => ({ ...l, purchase_order_id: po.id })));
  if (itemsErr) return { ok: false as const, error: itemsErr.message };

  revalidatePath("/admin/suppliers");
  return { ok: true as const, id: po.id };
}

type GrnLine = {
  inventory_item_id: string;
  quantity: number;
  unit_cost: number;
  po_item_id?: string | null;
  batch_number?: string | null;
  expires_on?: string | null;
};

export async function receiveGoods(input: {
  purchase_order_id: string | null;
  supplier_id: string;
  notes: string | null;
  lines: GrnLine[];
}) {
  const user = await requireAdmin();
  if (!input.lines.length) return { ok: false as const, error: "Add at least one line" };
  const admin = createServiceClient();

  const { data: numRow } = await admin.rpc("next_grn_number", { p_org: user.organization_id });
  const payload = {
    p_org: user.organization_id,
    p_po: input.purchase_order_id,
    p_supplier: input.supplier_id,
    p_grn_number: String(numRow ?? "GRN"),
    p_notes: input.notes,
    p_items: input.lines.map((l) => ({
      inventory_item_id: l.inventory_item_id,
      quantity: l.quantity,
      unit_cost_minor: Math.round(l.unit_cost * 100),
      po_item_id: l.po_item_id ?? null,
      batch_number: l.batch_number ?? null,
      expires_on: l.expires_on ?? null,
    })),
  };

  const { data, error } = await admin.rpc("receive_goods", payload);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/admin/suppliers");
  revalidatePath("/admin/inventory");
  return { ok: true as const, id: String(data) };
}
