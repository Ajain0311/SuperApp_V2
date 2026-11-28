import type { Metadata } from "next";
import { StaffWorkspace } from "@/components/staff-workspace";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Billing counter" };

export default async function BillingPage() {
  await requireStaff("BILLER");

  return (
    <StaffWorkspace
      title="Billing counter"
      description="Review orders received from helpers and finalize each customer’s bill."
      availability="The live queue, checkout, and printing will be available when the billing workflow is connected."
      sections={[
        { id: "queue", title: "Billing queue", description: "Open submitted orders from all helpers." },
        { id: "review", title: "Review and finalize", description: "Confirm order items and bill at the current catalogue prices." },
        { id: "invoices", title: "Invoices", description: "Open a finalized invoice for browser printing." },
      ]}
    />
  );
}
