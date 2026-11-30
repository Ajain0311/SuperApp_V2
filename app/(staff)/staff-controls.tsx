"use client";

import { signOut } from "@/app/login/actions";
import { setActiveStoreBroadcast } from "@/lib/billing-client";
import { useEffect, useState } from "react";

export function StaffControls({ role, displayName, storeId, userId }: { role: string; displayName?: string; storeId: string; userId: string }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    setActiveStoreBroadcast(storeId);
  }, [storeId]);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return <div className="flex flex-wrap items-center gap-3">
    {offline && <span role="status" className="rounded bg-amber-100 px-2 py-1 text-sm text-amber-950">Offline · Voice and billing require a connection</span>}
    <span className="text-sm text-muted-foreground">{displayName && `${displayName} · `}{role[0] + role.slice(1).toLowerCase()}</span>
    <form action={signOut} onSubmit={(event) => {
      const helperBill = `superapp:helper-bill:${storeId}:${userId}`;
      const drafts = `superapp:helper-orders:${storeId}:${userId}:`;
      const billing = `superapp:billing:${storeId}:${userId}`;
      const keys: string[] = [];
      try {
        for (let index = localStorage.length - 1; index >= 0; index--) {
          const key = localStorage.key(index);
          if (key && (key === helperBill || key.startsWith(drafts) || key === billing)) keys.push(key);
        }
        const pending = keys.some((key) => {
          if (key === billing) return true;
          const parsed = JSON.parse(localStorage.getItem(key) ?? "null");
          return Boolean(parsed?.pending || parsed?.billKey);
        });
        if (pending && !window.confirm("A bill request may still be pending. Stay signed in to retry, or sign out and clear the local retry copy.")) {
          event.preventDefault();
          return;
        }
      } catch {
        // Browser storage can be disabled or a previous draft malformed.
      }
      window.dispatchEvent(new Event("superapp:sign-out"));
      try {
        keys.forEach(key => localStorage.removeItem(key));
      } catch {
        // Browser storage can be disabled.
      }
    }}>
      <button className="min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-muted">Sign out</button>
    </form>
  </div>;
}
