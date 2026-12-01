"use client";

import { useEffect, useEffectEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
export { formatInr } from "./billing-money";

export type OrderStatus = "DRAFT" | "SUBMITTED" | "PROCESSING" | "COMPLETED" | "CANCELLED";
export type OrderResult = { order_id: string; status: OrderStatus; version: number };

const messages: Record<string, string> = {
  PRICE_CHANGED: "Catalogue prices changed. Review the current prices before billing.",
  // Legacy queue finalization only; primary CREATE_DIRECT_BILL path does not deduct stock.
  INSUFFICIENT_STOCK: "This legacy queue order could not be finalized. Prefer New Bill on the helper screen.",
  ORDER_ALREADY_CLAIMED: "Another biller has claimed this order.",
  ORDER_CLAIM_REQUIRED: "Claim this order before editing or billing.",
  INVALID_ORDER_STATE: "This action is no longer available for the order's current status.",
  OPERATION_CONFLICT: "The order changed. Refresh it before trying again.",
  INVALID_INPUT: "Check the order details and quantities.",
  STAFF_REQUIRED: "Your session expired. Sign in again and retry the pending action.",
  FORBIDDEN: "Your role cannot perform this action.",
  NOT_FOUND: "The order or product is no longer available.",
  BILLING_NOT_READY:
    "Billing is not ready on the server yet (create_direct_bill missing). Apply docs/ops/APPLY_STOCK_FREE_BILLING_HOSTED.sql in Supabase SQL Editor, then try Bill again.",
};

export class BillingError extends Error {
  constructor(public readonly code: string, public readonly uncertain: boolean) {
    super(messages[code] ?? (uncertain
      ? "The request outcome is unknown. Retry the same action when connected."
      : "The operation could not be completed."));
  }
}

export type DirectBillLine = { product_id: string; quantity: string };
export type DirectBillResult = {
  invoice_id: string;
  order_id: string;
  subtotal: string;
  tax_total: string;
  total: string;
};

export async function orderRequest<T>(payload: object): Promise<T> {
  try {
    const response = await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const isJson = response.headers.get("content-type")?.toLowerCase().includes("application/json");
    const result = isJson ? await response.json().catch(() => null) : null;
    if (!response.ok) {
      const code = result?.error?.code ?? "REQUEST_FAILED";
      // 503 BILLING_NOT_READY is definitive — do not ask the worker to blind-retry.
      const retryable = code !== "BILLING_NOT_READY"
        && (response.status >= 500 || [401, 408, 429].includes(response.status));
      throw new BillingError(code, retryable);
    }
    if (!result || !("data" in result)) throw new BillingError("INVALID_RESPONSE", true);
    return result.data as T;
  } catch (error) {
    if (error instanceof BillingError) throw error;
    throw new BillingError("NETWORK_ERROR", true);
  }
}

/**
 * Primary stock-free bill path: create an immutable invoice from catalogue lines.
 * Legacy SAVE_ORDER / REVIEW_ORDER / FINALIZE_INVOICE helpers remain for the queue path.
 */
export function createDirectBill(key: string, items: DirectBillLine[]) {
  return orderRequest<DirectBillResult>({
    operation: "CREATE_DIRECT_BILL",
    key,
    items,
  });
}

export type UpdateScope = "orders" | "catalogue" | "all";

let activeStoreId = "";

export function setActiveStoreBroadcast(storeId: string) {
  activeStoreId = storeId;
}

export async function broadcastStoreCatalogueChange(storeId = activeStoreId) {
  if (!storeId) return;
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return;
  const topic = `store:${storeId}:updates`;
  const existing = supabase.getChannels().find((channel) => channel.topic === `realtime:${topic}`);
  if (existing) {
    await existing.send({ type: "broadcast", event: "catalogue_changed", payload: {} }).catch(() => undefined);
    return;
  }
  const channel = supabase.channel(topic);
  await new Promise<void>((resolve) => {
    const timeout = window.setTimeout(() => {
      void supabase.removeChannel(channel);
      resolve();
    }, 2000);
    channel.subscribe(async (status) => {
      if (status !== "SUBSCRIBED") return;
      window.clearTimeout(timeout);
      await channel.send({ type: "broadcast", event: "catalogue_changed", payload: {} }).catch(() => undefined);
      await supabase.removeChannel(channel);
      resolve();
    });
  });
}

export function useOrderUpdates(storeId: string, refresh: (scope?: UpdateScope) => void) {
  const invalidate = useEffectEvent(refresh);
  useEffect(() => {
    setActiveStoreBroadcast(storeId);
    const supabase = createSupabaseBrowserClient();
    let timerId: number | undefined;
    let pendingScope: UpdateScope | undefined;
    let lastLoadedAt = 0;
    const mergeScope = (a: UpdateScope | undefined, b: UpdateScope): UpdateScope =>
      a === "all" || b === "all" || (a && a !== b) ? "all" : b;
    const reload = (immediate = false, scope: UpdateScope = "all") => {
      const now = Date.now();
      if (immediate || now - lastLoadedAt > 300) {
        lastLoadedAt = now;
        const merged = mergeScope(pendingScope, scope);
        pendingScope = undefined;
        invalidate(merged);
        return;
      }
      pendingScope = mergeScope(pendingScope, scope);
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        lastLoadedAt = Date.now();
        const merged = pendingScope ?? scope;
        pendingScope = undefined;
        invalidate(merged);
      }, 200);
    };
    reload(true, "all");
    const channel = supabase?.channel(`store:${storeId}:updates`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `store_id=eq.${storeId}` }, (payload) => {
        const nextStatus = (payload.new as { status?: string } | null)?.status;
        reload(false, nextStatus === "COMPLETED" ? "all" : "orders");
      })
      .on("broadcast", { event: "catalogue_changed" }, () => reload(false, "catalogue"))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") reload(false, "all");
      });
    const timer = window.setInterval(() => reload(false, "all"), 20_000);
    const onResume = () => reload(false, "all");
    window.addEventListener("online", onResume);
    window.addEventListener("focus", onResume);
    return () => {
      if (timerId) window.clearTimeout(timerId);
      window.clearInterval(timer);
      window.removeEventListener("online", onResume);
      window.removeEventListener("focus", onResume);
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [storeId]);
}
