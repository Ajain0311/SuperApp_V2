import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStaff, roleHome } from "@/lib/auth";
import { supabaseConfig } from "@/lib/supabase/config";
import { signIn } from "./actions";
import { LoginSubmit } from "./login-submit";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const hasAuthCookie = (await cookies()).getAll().some((cookie) => cookie.name.startsWith("sb-"));
  const staff = hasAuthCookie ? await getStaff() : null;
  if (staff) redirect(roleHome(staff.role));
  const { error } = await searchParams;
  const configured = supabaseConfig() !== null;
  const message = error === "staff"
    ? "This account does not have an active staff profile."
    : error === "credentials" ? "Check your username and password." : null;

  return (
    <main id="content" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="mb-2 text-3xl font-semibold">Staff sign in</h1>
      <p className="mb-6 text-sm text-muted-foreground">SuperApp V2 · Store staff login</p>
      {!configured && <p role="status" className="mb-4">Staff sign-in is awaiting Supabase configuration.</p>}
      {message && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm font-medium text-destructive">{message}</p>}
      <form action={signIn} className="grid gap-4">
        <label className="grid gap-1 text-sm font-medium">Username
          <input
            required
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="e.g. owner, billing, helper1"
            className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">Password
          <input required type="password" name="password" autoComplete="current-password" className="min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base" />
        </label>
        <LoginSubmit disabled={!configured} />
      </form>
    </main>
  );
}
