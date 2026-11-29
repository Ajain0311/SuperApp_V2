"use client";

import { useFormStatus } from "react-dom";

export function LoginSubmit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={disabled || pending}
      type="submit"
      className="min-h-11 rounded-lg bg-primary px-4 py-2 text-base font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
    >
      {pending ? "Signing in…" : "Sign in"}
    </button>
  );
}
