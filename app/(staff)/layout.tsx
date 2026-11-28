import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-border bg-card print:hidden">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" className="inline-flex min-h-11 items-center text-lg font-semibold text-primary">
            SuperApp
          </Link>
          <form action={signOut}>
            <button type="submit" className="min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-muted">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main id="content" className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12 print:m-0 print:max-w-none print:p-0">
        {children}
      </main>
    </>
  );
}
