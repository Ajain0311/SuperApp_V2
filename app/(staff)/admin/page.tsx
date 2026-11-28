import type { Metadata } from "next";
import { AdminInventory } from "@/components/admin-inventory";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Store administration" };

export default async function AdminPage() {
  await requireStaff("ADMIN");
  return <AdminInventory />;
}
