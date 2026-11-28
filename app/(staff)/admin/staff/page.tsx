import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StaffAccess } from "./staff-access";

export default async function StaffPage() {
  const staff = await requireStaff("ADMIN");
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();
  const [profiles, audit] = await Promise.all([
    supabase.from("profiles").select("id,display_name,role,active").eq("store_id", staff.store_id).order("display_name"),
    supabase.from("audit_logs").select("id,actor_id,action,entity_id,entity_type,created_at,details")
      .eq("store_id", staff.store_id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (profiles.error || audit.error) throw new Error("Staff access and audit history could not be loaded.");
  const names = new Map(profiles.data.map((profile) => [profile.id, profile.display_name]));

  return <div className="space-y-6">
    <Link className="inline-block rounded-lg border border-border px-3 py-2" href="/admin">Back to inventory</Link>
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h1 className="text-2xl font-semibold">Store staff</h1>
      {profiles.data.map((profile) => profile.role === "ADMIN"
        ? <p key={profile.id}>{profile.display_name} · Admin</p>
        : <StaffAccess key={`${profile.id}:${profile.role}:${profile.active}`} profile={profile} />)}
    </section>
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-xl font-semibold">Audit history</h2>
      {!audit.data.length && <p>No audit activity recorded.</p>}
      <ul className="divide-y divide-border">
        {audit.data.map((entry) => <li className="py-2" key={entry.id}>
          <p>{entry.action.replaceAll("_", " ")} · {names.get(entry.actor_id) ?? entry.actor_id}</p>
          <p className="break-all text-sm text-muted-foreground">
            {new Date(entry.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {entry.entity_type} {entry.entity_id}
          </p>
          {typeof entry.details?.reason === "string" && <p className="break-words text-sm">{entry.details.reason}</p>}
        </li>)}
      </ul>
    </section>
  </div>;
}
