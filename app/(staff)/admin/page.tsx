import type { Metadata } from "next";
import { StaffWorkspace } from "@/components/staff-workspace";
import { ManualProductEntry } from "@/components/manual-product-entry";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Store administration" };

export default async function AdminPage() {
  await requireStaff("ADMIN");

  return (
    <div className="space-y-6">
    <StaffWorkspace
      title="Store administration"
      description="Manage the catalogue, inventory and staff access for your store."
      availability="Manual product registration is available below."
      sections={[
        { id: "catalogue", title: "Product catalogue", description: "Register products and review variants, packaging and aliases." },
        { id: "inventory", title: "Stock and prices", description: "Replenish stock, reconcile physical counts and update prices." },
        { id: "staff", title: "Staff access", description: "Manage helper, billing and administrator access." },
        { id: "history", title: "Sales and stock history", description: "Review finalized sales and the inventory movement ledger." },
      ]}
    />
    <ManualProductEntry />
    </div>
  );
}
