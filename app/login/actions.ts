"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { roleHome, type StaffRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const credentials = z.object({
  username: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(1024),
});
const usernamePattern = /^[a-z0-9._-]+$/;

function resolveLoginEmail(raw: string) {
  const normalized = raw.trim().toLowerCase();
  if (normalized.includes("@")) {
    return z.email().max(254).safeParse(normalized);
  }
  if (!usernamePattern.test(normalized)) return { success: false as const };
  return { success: true as const, data: `${normalized}@superapp.local` };
}

export async function signIn(form: FormData) {
  const rawUsername = form.get("username") ?? form.get("email");
  const parsed = credentials.safeParse({ username: rawUsername, password: form.get("password") });
  if (!parsed.success) redirect("/login?error=credentials");
  const email = resolveLoginEmail(parsed.data.username);
  if (!email.success) redirect("/login?error=credentials");

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?error=configuration");
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: parsed.data.password,
  });
  if (error || !data.user) redirect("/login?error=credentials");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile?.active) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?error=staff");
  }
  redirect(roleHome(profile.role as StaffRole));
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
