import { redirect } from "next/navigation";
import { getStaff, roleHome } from "@/lib/auth";
import { supabaseConfig } from "@/lib/supabase/config";
import { signIn } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const staff = await getStaff();
  if (staff) redirect(roleHome(staff.role));
  const { error } = await searchParams;
  const configured = supabaseConfig() !== null;
  const message = error === "staff"
    ? "This account does not have an active staff profile."
    : error === "credentials" ? "Check your email and password." : null;

  return (
    <main id="content" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="mb-6 text-3xl font-semibold">Staff sign in</h1>
      {!configured && <p role="status" className="mb-4">Staff sign-in is awaiting Supabase configuration.</p>}
      {message && <p role="alert" className="mb-4 text-red-700">{message}</p>}
      <form action={signIn} className="grid gap-4">
        <label className="grid gap-1">Email
          <input required type="email" name="email" autoComplete="username" className="rounded-md border px-3 py-2" />
        </label>
        <label className="grid gap-1">Password
          <input required type="password" name="password" autoComplete="current-password" className="rounded-md border px-3 py-2" />
        </label>
        <button disabled={!configured} type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-white disabled:opacity-45">Sign in</button>
      </form>
    </main>
  );
}
