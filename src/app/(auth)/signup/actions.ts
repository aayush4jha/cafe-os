"use server";

import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";

export async function signupAction(formData: FormData) {
  const cafe_name = String(formData.get("cafe_name") ?? "").trim();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!cafe_name || !full_name || !email || !password) {
    redirect(`/signup?error=${encodeURIComponent("All required fields must be filled")}`);
  }

  const supabase = await createClient();

  const { data: signup, error: signErr } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name } },
  });

  if (signErr || !signup.user) {
    redirect(`/signup?error=${encodeURIComponent(signErr?.message ?? "Sign up failed")}`);
  }

  const admin = createServiceClient();
  const { error: rpcErr } = await admin.rpc("bootstrap_cafe", {
    p_user_id: signup.user.id,
    p_cafe_name: cafe_name,
    p_full_name: full_name,
    p_phone: phone || null,
    p_email: email,
  });

  if (rpcErr) {
    redirect(`/signup?error=${encodeURIComponent(rpcErr.message)}`);
  }

  redirect("/admin");
}
