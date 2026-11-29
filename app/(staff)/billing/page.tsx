import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaff, roleHome } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BillingCounter } from "./billing-counter";

export const metadata: Metadata = { title: "Billing counter" };

export default async function BillingPage() {
  const supabase = await createSupabaseServerClient();
  const [staff, store] = await Promise.all([
    getStaff(),
    supabase?.from("stores").select("timezone").maybeSingle(),
  ]);
  if (!staff) redirect("/login");
  if (staff.role === "HELPER") redirect(roleHome(staff.role));
  return <BillingCounter storeId={staff.store_id} userId={staff.id} isAdmin={staff.role === "ADMIN"}
    timeZone={store?.data?.timezone ?? "Asia/Kolkata"} />;
}
