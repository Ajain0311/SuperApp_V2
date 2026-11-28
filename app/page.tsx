import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getStaff, roleHome } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const staff = await getStaff();
  if (staff) redirect(roleHome(staff.role));

  return (
    <main id="content" className="mx-auto flex min-h-[80dvh] max-w-3xl items-center px-4 py-12 sm:px-8">
      <Card className="w-full space-y-6 p-8 sm:p-12">
        <div className="space-y-3">
          <p className="font-semibold text-primary">SuperApp V2</p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Shop workspace</h1>
          <p className="text-muted-foreground">Sign in to open your inventory, order or billing workspace.</p>
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90"
        >
          Staff sign in
        </Link>
      </Card>
    </main>
  );
}
