import type { Metadata } from "next";
import { StaffWorkspace } from "@/components/staff-workspace";
import { requireStaff } from "@/lib/auth";
import { HelperVoicePreview } from "./voice-preview";

export const metadata: Metadata = { title: "Helper" };

export default async function HelperPage() {
  await requireStaff("HELPER");

  return (
    <div className="space-y-6">
    <StaffWorkspace
      title="Customer orders"
      description="Prepare a separate order for each customer and send confirmed items to the billing counter."
      availability="Order entry and status tracking will be available when the order workflow is connected."
      sections={[
        { id: "entry", title: "Order entry", description: "Each customer receives an independent order." },
        { id: "review", title: "Review products", description: "Resolve variants and confirm quantities before sending." },
        { id: "status", title: "Submitted orders", description: "Track orders sent to the billing counter." },
      ]}
    />
    <HelperVoicePreview />
    </div>
  );
}
