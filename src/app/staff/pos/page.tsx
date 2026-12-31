import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { Topbar } from "@/components/shell/topbar";
import { PosClient } from "./pos-client";

export default async function PosPage() {
  const user = await requireStaff();
  const supabase = await createClient();

  const [cats, items, variants, addons, itemAddons, tables, branches] = await Promise.all([
    supabase.from("menu_categories").select("*").eq("organization_id", user.organization_id!).eq("is_active", true).order("sort_order"),
    supabase.from("menu_items").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase.from("menu_variants").select("*"),
    supabase.from("menu_addons").select("*").eq("organization_id", user.organization_id!).eq("is_active", true),
    supabase.from("menu_item_addons").select("*"),
    supabase.from("tables").select("*").eq("organization_id", user.organization_id!).order("name"),
    supabase.from("branches").select("*").eq("organization_id", user.organization_id!).order("created_at"),
  ]);

  return (
    <>
      <Topbar title="Point of sale" subtitle="Take orders quickly" />
      <PosClient
        categories={cats.data ?? []}
        items={items.data ?? []}
        variants={variants.data ?? []}
        addons={addons.data ?? []}
        itemAddons={itemAddons.data ?? []}
        tables={tables.data ?? []}
        branches={branches.data ?? []}
        defaultBranchId={user.branch_id ?? (branches.data?.[0]?.id as string | undefined) ?? ""}
      />
    </>
  );
}
