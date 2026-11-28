"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { BillingError, formatInr, orderRequest, useOrderUpdates, type OrderStatus } from "@/lib/billing-client";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Candidate } from "@/components/inventory-model";

type QueueOrder = {
  id: string; helper_name: string; status: OrderStatus; version: number; claimed_by: string | null;
  submitted_at: string | null; estimated_total: string; item_count: number;
};
type ReviewLine = {
  product_id: string; product_name: string; sku_code: string; brand: string; variant: string;
  quantity: string; unit_price: string; submitted_unit_price: string | null; line_total: string;
  selling_unit: string; stock_quantity: string; available: boolean;
};
type Review = {
  order_id: string; version: number; price_token: string; price_changed: boolean;
  subtotal: string; tax_total: string; total: string; prices_include_tax: boolean; items: ReviewLine[];
};
type Invoice = { id: string; created_at: string; total: string; order_id: string };
type Item = { product_id: string; label: string; sellingUnit: string; quantity: string };
type Action = Record<string, unknown> & { key: string; orderId: string | null; operation: string };

const button = "rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const primary = `${button} bg-primary text-primary-foreground`;
const field = "min-w-0 rounded-lg border border-input bg-card px-3 py-2";

export function BillingCounter({ storeId, userId, isAdmin }: { storeId: string; userId: string; isAdmin: boolean }) {
  const [queue, setQueue] = useState<QueueOrder[]>([]);
  const [otherOrders, setOtherOrders] = useState<QueueOrder[]>([]);
  const [history, setHistory] = useState<Invoice[]>([]);
  const [historyPage, setHistoryPage] = useState(0);
  const [queueError, setQueueError] = useState("");
  const [queueLoading, setQueueLoading] = useState(true);
  const [selected, setSelected] = useState("");
  const [review, setReview] = useState<Review>();
  const [reviewLoading, setReviewLoading] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Candidate[]>([]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [sound, setSound] = useState(false);
  const [invoiceId, setInvoiceId] = useState("");
  const [pending, setPending] = useState<Action>();
  const [initialized, setInitialized] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const previouslySeen = useRef<Set<string> | null>(null);
  const refreshSequence = useRef(0);
  const detailSequence = useRef(0);
  const searchSequence = useRef(0);
  const actionInFlight = useRef(false);
  const storageKey = `superapp:billing:${storeId}:${userId}`;
  const order = queue.find((entry) => entry.id === selected) ?? otherOrders.find((entry) => entry.id === selected);
  const ownsClaim = order?.status === "PROCESSING" && order.claimed_by === userId;
  const canRelease = order?.status === "PROCESSING" && (ownsClaim || isAdmin);
  const reviewed = review?.order_id === selected && review.version === order?.version;

  function playNotification() {
    const context = audio.current;
    if (!context || context.state !== "running") return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.2);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.2);
  }

  async function refresh(page = historyPage) {
    if (!initialized) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const action = JSON.parse(saved) as Action;
          setPending(action);
          setSelected(action.orderId ?? "");
        }
      } catch {
        setError("Pending actions could not be loaded from this browser.");
      }
      setInitialized(true);
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setQueueError("The billing connection is unavailable.");
      setQueueLoading(false);
      return;
    }
    const sequence = ++refreshSequence.current;
    const ordersForStore = () => supabase.from("orders").select("id,helper_name,status,version,claimed_by,submitted_at,estimated_total:estimated_total::text,item_count")
      .eq("store_id", storeId);
    const [orders, invoices, other] = await Promise.all([
      ordersForStore().in("status", ["SUBMITTED", "PROCESSING"]).order("submitted_at").limit(200),
      supabase.from("invoices").select("id,created_at,total:total::text,order_id").eq("store_id", storeId)
        .order("created_at", { ascending: false }).order("id").range(page * 50, page * 50 + 50),
      isAdmin ? ordersForStore().in("status", ["DRAFT", "CANCELLED"]).order("updated_at", { ascending: false }).limit(50) : null,
    ]);
    if (sequence !== refreshSequence.current) return;
    setQueueLoading(false);
    if (orders.error || invoices.error || other?.error) {
      setQueueError("Could not refresh billing. Your current view is still available.");
      return;
    }
    const next = orders.data as QueueOrder[];
    if (sound && previouslySeen.current && next.some((entry) => entry.status === "SUBMITTED" && !previouslySeen.current?.has(entry.id))) {
      playNotification();
    }
    previouslySeen.current = new Set(next.map((entry) => entry.id));
    setQueue(next);
    setOtherOrders((other?.data ?? []) as QueueOrder[]);
    setHistory(invoices.data as Invoice[]);
    setHistoryPage(page);
    setQueueError("");
    const latest = [...next, ...(other?.data ?? [])].find((entry) => entry.id === selected);
    if (latest && order && latest.version !== order.version && !editing && !actionInFlight.current && !pending) {
      void loadReview(latest.id);
    }
  }

  useOrderUpdates(storeId, refresh);

  async function loadReview(id: string) {
    const sequence = ++detailSequence.current;
    ++searchSequence.current;
    setConfirmed(false);
    setEditing(false);
    setReview(undefined);
    setReviewLoading(true);
    try {
      const details = await orderRequest<Review>({ operation: "REVIEW_ORDER", orderId: id });
      if (sequence !== detailSequence.current) return;
      setReview(details);
      setItems(details.items.map((item) => ({
        product_id: item.product_id, label: [item.brand, item.product_name, item.variant, item.sku_code].filter(Boolean).join(" · "),
        sellingUnit: item.selling_unit, quantity: item.quantity,
      })));
    } catch (cause) {
      if (sequence === detailSequence.current) setError((cause as Error).message);
    } finally {
      if (sequence === detailSequence.current) setReviewLoading(false);
    }
  }

  function select(entry: QueueOrder) {
    setSelected(entry.id);
    setError("");
    setReason("");
    setMatches([]);
    void loadReview(entry.id);
  }

  async function act(action: Action) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true);
    setError("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(action));
      setPending(action);
      const result = await orderRequest<{ invoice_id?: string }>(action);
      localStorage.removeItem(storageKey);
      setPending(undefined);
      if (result.invoice_id) setInvoiceId(result.invoice_id);
      if (result.invoice_id || action.action === "CANCEL") {
        setSelected("");
        setReview(undefined);
      } else if (action.orderId) {
        await loadReview(action.orderId);
      }
    } catch (cause) {
      setError(cause instanceof BillingError ? cause.message : "This browser could not store or clear the pending billing action.");
      if (cause instanceof BillingError && !cause.uncertain) {
        localStorage.removeItem(storageKey);
        setPending(undefined);
        if (cause.code === "PRICE_CHANGED" && action.orderId) await loadReview(action.orderId);
      }
    } finally {
      actionInFlight.current = false;
      setBusy(false);
      void refresh();
    }
  }

  function transition(action: "CLAIM" | "RELEASE" | "CANCEL") {
    if (!order || pending) return;
    void act({ operation: "TRANSITION_ORDER", key: crypto.randomUUID(), orderId: order.id,
      expectedVersion: order.version, action, reason: action === "CANCEL" ? reason.trim() : null });
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    const sequence = ++searchSequence.current;
    setError("");
    setMatches([]);
    try {
      const results = await orderRequest<Candidate[]>({ query: query.trim() });
      if (sequence !== searchSequence.current) return;
      setMatches(results);
      if (!results.length) setError("No matching products found.");
    } catch (cause) {
      if (sequence === searchSequence.current) setError((cause as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Billing counter</h1>
        <div className="flex gap-2">
          <button className={button} onClick={() => void refresh()}>Refresh queue</button>
          <button className={button} aria-pressed={sound} onClick={async () => {
            if (sound) { setSound(false); return; }
            try {
              audio.current ??= new AudioContext();
              await audio.current.resume();
              setSound(true);
              playNotification();
            } catch { setError("Notification sound is unavailable."); }
          }}>{sound ? "Mute new orders" : "Enable order sound"}</button>
        </div>
      </header>
      {queueError && <p role="status" className="text-destructive">{queueError}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {pending && <div className="flex items-center gap-3 rounded-lg border p-3">
        <p>A billing action is pending. Retry it with its original request ID.</p>
        <button className={primary} disabled={busy} onClick={() => void act(pending)}>Retry action</button>
      </div>}
      {invoiceId && <Link className={primary} href={`/billing/invoices/${invoiceId}`}>Open finalized invoice</Link>}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.5fr]">
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-lg font-semibold">Incoming orders</h2>
          {queueLoading && <p role="status" className="text-muted-foreground">Loading orders…</p>}
          {!queueLoading && !queueError && !queue.length && <p className="text-muted-foreground">No orders waiting for billing.</p>}
          <ul className="space-y-2">
            {queue.map((entry) => <li key={entry.id}>
              <button type="button" aria-pressed={selected === entry.id} disabled={busy || !!pending}
                className="w-full rounded-lg border border-border p-3 text-left aria-pressed:bg-secondary disabled:opacity-60"
                onClick={() => select(entry)}>
                <span className="block font-semibold">Order {entry.id} · {entry.helper_name}</span>
                <span className="block text-sm text-muted-foreground">
                  {entry.submitted_at && new Date(entry.submitted_at).toLocaleString("en-IN")} · {entry.item_count} products · {formatInr(entry.estimated_total)} estimated
                </span>
                <span className="text-sm">{entry.status}{entry.claimed_by === userId ? " · Claimed by you" : ""}</span>
              </button>
            </li>)}
          </ul>
        </section>
        <section className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h2 className="text-lg font-semibold">Order review</h2>
          {!order && <p className="text-muted-foreground">Select an incoming order to review it.</p>}
          {order && <>
            <div className="flex flex-wrap gap-2">
              {order.status === "SUBMITTED" && <button className={primary} disabled={busy || !!pending} onClick={() => transition("CLAIM")}>Claim order</button>}
              {canRelease && <button className={button} disabled={busy || !!pending} onClick={() => transition("RELEASE")}>Release order</button>}
              <button className={button} disabled={busy || !!pending} onClick={() => void loadReview(order.id)}>Refresh order details</button>
            </div>
            {reviewLoading && <p role="status" className="text-muted-foreground">Loading order details…</p>}
            {!reviewLoading && !reviewed && <p className="text-muted-foreground">Load current order details before billing.</p>}
            {reviewed && review && <>
              {review.price_changed && <p role="status" className="rounded-lg bg-muted p-3">One or more catalogue prices differ from the submitted prices.</p>}
              <ul className="divide-y divide-border">
                {editing ? items.map((item, index) => <li className="flex flex-wrap items-center gap-2 py-2" key={item.product_id}>
                  <span className="grow">{item.label}</span>
                  <input aria-label={`Quantity for ${item.label}`} className={`${field} w-24`} inputMode={item.sellingUnit === "pc" ? "numeric" : "decimal"}
                    value={item.quantity} onChange={(event) => setItems(items.map((line, i) => i === index ? { ...line, quantity: event.target.value } : line))} />
                  <span>{item.sellingUnit}</span>
                  <button className={button} onClick={() => setItems(items.filter((line) => line.product_id !== item.product_id))}>Remove</button>
                </li>) : review.items.map((item) => <li className="py-2" key={item.product_id}>
                  <div className="font-medium">{[item.brand, item.product_name, item.variant, item.sku_code].filter(Boolean).join(" · ")}</div>
                  <div>{item.quantity} {item.selling_unit} × {formatInr(item.unit_price)} = {formatInr(item.line_total)}</div>
                  {item.submitted_unit_price != null && formatInr(item.submitted_unit_price) !== formatInr(item.unit_price) &&
                    <div className="text-sm">Submitted at {formatInr(item.submitted_unit_price)} per {item.selling_unit}</div>}
                  <div className={item.available ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
                    {item.available ? "Available stock" : "Unavailable or insufficient stock"} · {item.stock_quantity} {item.selling_unit}
                  </div>
                </li>)}
              </ul>
              {editing ? <>
                <form className="flex flex-wrap gap-2" onSubmit={search}>
                  <input className={field} aria-label="Search catalogue" value={query} onChange={(event) => setQuery(event.target.value)} required />
                  <button className={button}>Search catalogue</button>
                </form>
                {matches.map((match) => <button className={`${button} mr-2`} key={match.product_id}
                  disabled={items.some((item) => item.product_id === match.product_id)}
                  onClick={() => setItems([...items, { product_id: match.product_id, label: [match.brand, match.name, match.variant, match.sku_code].filter(Boolean).join(" · "), sellingUnit: match.selling_unit, quantity: "1" }])}>
                  Add {match.name} · {match.sku_code}</button>)}
                <div className="flex gap-2">
                  <button className={primary} disabled={busy || !!pending || !items.length} onClick={() => void act({
                    operation: "SAVE_ORDER", key: crypto.randomUUID(), orderId: order.id, expectedVersion: review.version,
                    submit: false, items: items.map(({ product_id, quantity }) => ({ product_id, quantity })),
                  })}>Save changes</button>
                  <button className={button} onClick={() => void loadReview(order.id)}>Discard changes</button>
                </div>
              </> : <>
                <p>Subtotal {formatInr(review.subtotal)} · Configured tax {formatInr(review.tax_total)}</p>
                <p className="font-semibold">Total {formatInr(review.total)}</p>
                <p className="text-sm text-muted-foreground">Catalogue prices {review.prices_include_tax ? "include" : "exclude"} configured taxes.</p>
                {ownsClaim && <div className="space-y-3">
                  <button className={button} disabled={busy || !!pending} onClick={() => { setEditing(true); setConfirmed(false); }}>Edit products</button>
                  <label className="flex gap-2"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirm current prices and total</label>
                  <button className={primary} disabled={busy || !!pending || !confirmed || !review.items.length || review.items.some((item) => !item.available)}
                    onClick={() => void act({ operation: "FINALIZE_INVOICE", key: crypto.randomUUID(), orderId: order.id,
                      expectedVersion: review.version, priceToken: review.price_token })}>Finalize invoice</button>
                </div>}
              </>}
            </>}
            {(canRelease || order.status === "SUBMITTED" || (isAdmin && order.status === "DRAFT")) && <form className="flex flex-wrap gap-2 border-t border-border pt-3"
              onSubmit={(event) => { event.preventDefault(); transition("CANCEL"); }}>
              <input className={field} aria-label="Cancellation reason" placeholder="Cancellation reason" required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
              <button className={button} disabled={busy || !!pending || !reason.trim()}>Cancel order</button>
            </form>}
          </>}
        </section>
      </div>
      {isAdmin && <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 text-lg font-semibold">Recent drafts and cancellations</h2>
        {!otherOrders.length && <p className="text-muted-foreground">No draft or cancelled orders.</p>}
        <ul className="space-y-2">
          {otherOrders.map((entry) => <li key={entry.id}>
            <button className={button} aria-pressed={entry.id === selected} disabled={busy || !!pending}
              onClick={() => select(entry)}>{entry.status} · {entry.helper_name} · Order {entry.id}</button>
          </li>)}
        </ul>
      </section>}
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 text-lg font-semibold">Completed invoices</h2>
        {!history.length && <p className="text-muted-foreground">No completed invoices.</p>}
        <ul className="divide-y divide-border">
          {history.slice(0, 50).map((invoice) => <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>Invoice {invoice.id} · {new Date(invoice.created_at).toLocaleString("en-IN")} · {formatInr(invoice.total)} · Order {invoice.order_id}</span>
            <Link className={button} href={`/billing/invoices/${invoice.id}`}>Open invoice</Link>
          </li>)}
        </ul>
        <div className="mt-3 flex gap-2">
          {historyPage > 0 && <button className={button} onClick={() => void refresh(historyPage - 1)}>Newer invoices</button>}
          {history.length > 50 && <button className={button} onClick={() => void refresh(historyPage + 1)}>Older invoices</button>}
        </div>
      </section>
    </div>
  );
}
