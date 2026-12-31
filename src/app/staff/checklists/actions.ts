"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

export async function startRun(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const templateId = String(formData.get("template_id"));

  const { data: items } = await supabase
    .from("checklist_template_items")
    .select("id, label, sort_order")
    .eq("template_id", templateId)
    .order("sort_order");

  const { data: run, error } = await supabase
    .from("checklist_runs")
    .insert({
      organization_id: user.organization_id,
      template_id: templateId,
      branch_id: user.branch_id,
    })
    .select("id")
    .single();
  if (error) throw error;

  if (items?.length && run) {
    await supabase.from("checklist_run_items").insert(
      items.map((it) => ({ run_id: run.id, item_id: it.id, label: it.label }))
    );
  }
  revalidatePath("/staff/checklists");
}

export async function toggleRunItem(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const done = String(formData.get("done")) === "true";

  const { error } = await supabase
    .from("checklist_run_items")
    .update({
      done: !done,
      done_at: !done ? new Date().toISOString() : null,
      done_by: !done ? user.id : null,
    })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/staff/checklists");
}

export async function completeRun(formData: FormData) {
  const user = await requireStaff();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const { error } = await supabase
    .from("checklist_runs")
    .update({ completed_at: new Date().toISOString(), completed_by: user.id })
    .eq("id", id);
  if (error) throw error;
  revalidatePath("/staff/checklists");
}
