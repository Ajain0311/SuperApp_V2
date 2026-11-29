import Link from "next/link";
import type { ReactNode } from "react";
import { getStaff } from "@/lib/auth";
import { redirect } from "next/navigation";
import { StaffControls } from "./staff-controls";

export const dynamic = "force-dynamic";

const links = {
  ADMIN: [["Dashboard", "/admin/dashboard"], ["Products & inventory", "/admin"], ["Orders & invoices", "/billing"], ["Staff & audit", "/admin/staff"], ["Settings", "/admin/settings"]],
  BILLER: [["Orders", "/billing"], ["Invoices", "/billing#invoices"]],
  HELPER: [["New order", "/helper#new-order"], ["Drafts", "/helper#active-drafts"], ["Submitted", "/helper#submitted-orders"]],
};

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  return (
    <>
      <header className="border-b border-border bg-card print:hidden">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center text-lg font-semibold text-primary">
            SuperApp V2
          </Link>
          <StaffControls role={staff.role} displayName={staff.display_name} storeId={staff.store_id} userId={staff.id} />
        </div>
        <nav aria-label="Staff navigation" className="mx-auto flex max-w-6xl flex-wrap gap-x-4 px-4 sm:px-8">
          {links[staff.role].map(([label, path]) =>
            <Link key={path} href={path} prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{label}</Link>
          )}
        </nav>
      </header>
      <main id="content" className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12 print:m-0 print:max-w-none print:p-0">
        {children}
      </main>
    </>
  );
}
