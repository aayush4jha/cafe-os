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

  const admin = createServiceClient();

  // Resolve the auth user: create new, or adopt an orphan from a prior failed attempt.
  let userId: string | null = null;
  let adoptedExisting = false;

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
  });

  if (created?.user) {
    userId = created.user.id;
  } else {
    const msg = (createErr?.message ?? "").toLowerCase();
    const alreadyExists =
      msg.includes("already been registered") ||
      msg.includes("already registered") ||
      msg.includes("already exists") ||
      msg.includes("duplicate") ||
      (createErr && (createErr as unknown as { status?: number }).status === 422);

    if (!alreadyExists) {
      redirect(`/signup?error=${encodeURIComponent(createErr?.message ?? "Sign up failed")}`);
    }

    // Find the existing user.
    const existingId = await findAuthUserIdByEmail(admin, email);
    if (!existingId) {
      redirect(`/signup?error=${encodeURIComponent("That email is registered but we could not load it. Try sign-in.")}`);
    }

    // Does this user already belong to a cafe? If so, they should log in.
    const { data: empRow } = await admin
      .from("employees")
      .select("id")
      .eq("user_id", existingId)
      .maybeSingle();
    if (empRow) {
      redirect(`/login?next=/admin&error=${encodeURIComponent("This email already has a cafe — please sign in")}`);
    }

    // Reset password so the user can actually log in, then adopt.
    await admin.auth.admin.updateUserById(existingId!, {
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });
    userId = existingId!;
    adoptedExisting = true;
  }

  // Bootstrap the cafe (org + branch + settings + owner employee + audit row).
  const { error: rpcErr } = await admin.rpc("bootstrap_cafe", {
    p_user_id: userId!,
    p_cafe_name: cafe_name,
    p_full_name: full_name,
    p_phone: phone || null,
    p_email: email,
  });

  if (rpcErr) {
    // Only delete if we just created this user — never nuke someone else's account.
    if (!adoptedExisting) {
      await admin.auth.admin.deleteUser(userId!);
    }
    redirect(`/signup?error=${encodeURIComponent(rpcErr.message)}`);
  }

  // Sign them in via the cookie-bearing client so middleware can see the session.
  const supabase = await createClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
  if (signInErr) {
    redirect(`/login?error=${encodeURIComponent("Account created — please sign in to continue")}`);
  }

  redirect("/admin");
}

// Walks the admin.auth.admin.listUsers pages to find a user by email.
// (A direct `getUserByEmail` isn't exposed in the public JS SDK.)
async function findAuthUserIdByEmail(
  admin: ReturnType<typeof createServiceClient>,
  email: string
): Promise<string | null> {
  const needle = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users?.length) return null;
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === needle);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}
