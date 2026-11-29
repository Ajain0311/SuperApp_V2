import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const staffProfile = z.object({
  id: z.uuid(),
  store_id: z.uuid(),
  display_name: z.string().optional(),
  role: z.enum(["ADMIN", "BILLER", "HELPER"]),
});

export type Staff = z.infer<typeof staffProfile>;
export type StaffRole = Staff["role"];

const homes: Record<StaffRole, string> = { ADMIN: "/admin/dashboard", BILLER: "/billing", HELPER: "/helper" };

export function roleHome(role: StaffRole) {
  return homes[role];
}

type SupabaseServerClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

async function readStaff(supabase: SupabaseServerClient) {
  const { data: auth } = await supabase.auth.getClaims();
  const id = auth?.claims.sub;
  if (!id) return null;

  const { data } = await supabase.from("profiles").select("id, store_id, role, display_name")
    .eq("id", id).eq("active", true).maybeSingle();
  return staffProfile.safeParse(data).data ?? null;
}

// React cache deduplicates this zero-argument lookup only within one server render.
// API actions that provide a client retain their uncached, request-specific behavior.
const readRequestStaff = cache(async () => {
  const supabase = await createSupabaseServerClient();
  return supabase ? readStaff(supabase) : null;
});

export async function getStaff(client?: SupabaseServerClient) {
  return client ? readStaff(client) : readRequestStaff();
}

export async function requireStaff(role: StaffRole) {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  if (staff.role !== role) redirect(roleHome(staff.role));
  return staff;
}
