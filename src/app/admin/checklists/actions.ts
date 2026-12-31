"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

export async function createTemplate(formData: FormData) {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checklist_templates")
    .insert({
      organization_id: user.organization_id,
      name: String(formData.get("name")),
      kind: String(formData.get("kind") ?? "custom"),
    })
    .select("id")
    .single();
  if (error) throw error;

  const raw = String(formData.get("items") ?? "");
  const items = raw
    .split("\n")
    .map((l, i) => ({ label: l.trim(), sort_order: i }))
    .filter((r) => r.label.length > 0);
  if (items.length && data) {
    await supabase
      .from("checklist_template_items")
      .insert(items.map((it) => ({ ...it, template_id: data.id })));
  }
  revalidatePath("/admin/checklists");
  revalidatePath("/staff/checklists");
}

export async function deleteTemplate(formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("checklist_templates").delete().eq("id", String(formData.get("id")));
  if (error) throw error;
  revalidatePath("/admin/checklists");
}
