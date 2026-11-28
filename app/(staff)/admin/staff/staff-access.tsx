"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { orderRequest } from "@/lib/billing-client";

export function StaffAccess({ profile }: { profile: { id: string; display_name: string; role: string; active: boolean } }) {
  const router = useRouter();
  const [role, setRole] = useState(profile.role);
  const [active, setActive] = useState(profile.active);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await orderRequest({ operation: "SET_STAFF_ACCESS", profileId: profile.id, role, active });
      router.refresh();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={save} className="flex flex-wrap items-center gap-3 border-t border-border py-3">
    <strong className="min-w-32">{profile.display_name}</strong>
    <select className="rounded-lg border border-input p-2" aria-label={`Role for ${profile.display_name}`} value={role}
      onChange={(event) => setRole(event.target.value)}>
      <option value="HELPER">Helper</option><option value="BILLER">Biller</option>
    </select>
    <label className="flex gap-2"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Active</label>
    <button className="rounded-lg bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50"
      disabled={pending || (role === profile.role && active === profile.active)}>Save access</button>
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </form>;
}
