import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { HelperOrders } from "./helper-orders";

export const metadata: Metadata = { title: "Billing" };

export default async function HelperPage() {
  const staff = await requireStaff("HELPER");
  return <HelperOrders storeId={staff.store_id} userId={staff.id} />;
}
