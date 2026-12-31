"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { landingFor, type Role } from "@/lib/rbac";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    redirect(`/login?error=${encodeURIComponent(error?.message ?? "Sign in failed")}`);
  }

  // Look up the user's role from the employees table (bypassing cookie-client
  // RLS surprises by asking via a plain select — RLS will let them see their
  // own row once current_org() resolves).
  const { data: profile } = await supabase
    .from("employees")
    .select("role")
    .eq("user_id", data.user.id)
    .maybeSingle();

  const role = (profile?.role as Role | null) ?? null;

  // If the account exists but isn't linked to any cafe, don't send them on a
  // redirect loop — sign them out and show a clear error.
  if (!role) {
    await supabase.auth.signOut();
    redirect(
      `/login?error=${encodeURIComponent(
        "This account isn't linked to a cafe. Sign up to create one, or ask an owner to invite you."
      )}`
    );
  }

  if (next) redirect(next);
  redirect(landingFor(role));
}
