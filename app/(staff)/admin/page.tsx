import type { Metadata } from "next";
import Link from "next/link";
import { CatalogueManager } from "@/components/catalogue/catalogue-manager";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Products" };

export default async function AdminPage() {
  await requireStaff("ADMIN");
  return <>
    <Link href="/billing" prefetch={false} className="mb-4 inline-block rounded-lg border border-border px-3 py-2">Orders and invoices</Link>
    <Link href="/admin/staff" prefetch={false} className="mb-4 ml-2 inline-block rounded-lg border border-border px-3 py-2">Staff and audit history</Link>
    <CatalogueManager />
  </>;
}
