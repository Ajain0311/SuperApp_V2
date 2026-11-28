"use client";

import { useEffect, useEffectEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
export { formatInr } from "./billing-money";

export type OrderStatus = "DRAFT" | "SUBMITTED" | "PROCESSING" | "COMPLETED" | "CANCELLED";
export type OrderResult = { order_id: string; status: OrderStatus; version: number };

const messages: Record<string, string> = {
  PRICE_CHANGED: "Catalogue prices changed. Review the current prices before billing.",
  INSUFFICIENT_STOCK: "There is insufficient stock. Refresh the order and adjust its quantities.",
  ORDER_ALREADY_CLAIMED: "Another biller has claimed this order.",
  ORDER_CLAIM_REQUIRED: "Claim this order before editing or billing.",
  INVALID_ORDER_STATE: "This action is no longer available for the order's current status.",
  OPERATION_CONFLICT: "The order changed. Refresh it before trying again.",
  INVALID_INPUT: "Check the order details and quantities.",
  STAFF_REQUIRED: "Your session expired. Sign in again and retry the pending action.",
  FORBIDDEN: "Your role cannot perform this action.",
  NOT_FOUND: "The order or product is no longer available.",
};

export class BillingError extends Error {
  constructor(public readonly code: string, public readonly uncertain: boolean) {
    super(messages[code] ?? (uncertain
      ? "The request outcome is unknown. Retry the same action when connected."
      : "The operation could not be completed."));
  }
}

export async function orderRequest<T>(payload: object): Promise<T> {
  try {
    const response = await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json();
    if (!response.ok) {
      const retryable = response.status >= 500 || [401, 408, 429].includes(response.status);
      throw new BillingError(result.error?.code ?? "REQUEST_FAILED", retryable);
    }
    if (!("data" in result)) throw new BillingError("INVALID_RESPONSE", true);
    return result.data as T;
  } catch (error) {
    if (error instanceof BillingError) throw error;
    throw new BillingError("NETWORK_ERROR", true);
  }
}

export function useOrderUpdates(storeId: string, refresh: () => void) {
  const invalidate = useEffectEvent(refresh);
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const reload = () => invalidate();
    reload();
    const channel = supabase?.channel(`orders:${storeId}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `store_id=eq.${storeId}` }, reload)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") reload();
      });
    const timer = window.setInterval(reload, 20_000);
    window.addEventListener("online", reload);
    window.addEventListener("focus", reload);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", reload);
      window.removeEventListener("focus", reload);
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [storeId]);
}
