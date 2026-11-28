import "server-only";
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

export async function getStaff(client?: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>) {
  const supabase = client ?? await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: auth } = await supabase.auth.getClaims();
  const id = auth?.claims.sub;
  if (!id) return null;

  const { data } = await supabase.from("profiles").select("id, store_id, role, display_name")
    .eq("id", id).eq("active", true).maybeSingle();
  return staffProfile.safeParse(data).data ?? null;
}

export async function requireStaff(role: StaffRole) {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  if (staff.role !== role) redirect(roleHome(staff.role));
  return staff;
}
