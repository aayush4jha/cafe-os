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

  if (next) redirect(next);

  const { data: profile } = await supabase
    .from("employees")
    .select("role")
    .eq("user_id", data.user.id)
    .maybeSingle();

  redirect(landingFor((profile?.role as Role | null) ?? null));
}
