"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getStaff, roleHome } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const credentials = z.object({ email: z.email().max(254), password: z.string().min(1).max(1024) });

export async function signIn(form: FormData) {
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) redirect("/login?error=credentials");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?error=configuration");
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/login?error=credentials");
  const staff = await getStaff(supabase);
  if (!staff) {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?error=staff");
  }
  redirect(roleHome(staff.role));
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
