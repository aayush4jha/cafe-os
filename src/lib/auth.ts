import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { canAccessAdmin, canAccessStaff, type Role } from "./rbac";

export type SessionUser = {
  id: string;
  email: string | null;
  role: Role | null;
  full_name: string | null;
  organization_id: string | null;
  branch_id: string | null;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return null;

  const { data: profile } = await supabase
    .from("employees")
    .select("role, full_name, organization_id, branch_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  return {
    id: auth.user.id,
    email: auth.user.email ?? null,
    role: (profile?.role as Role | undefined) ?? null,
    full_name: (profile?.full_name as string | null | undefined) ?? null,
    organization_id: (profile?.organization_id as string | null | undefined) ?? null,
    branch_id: (profile?.branch_id as string | null | undefined) ?? null,
  };
}

export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (!canAccessAdmin(user.role)) redirect("/staff");
  return user;
}

export async function requireStaff() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/staff");
  if (!canAccessStaff(user.role)) redirect("/login");
  return user;
}
