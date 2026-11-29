"use client";

import { storeTimeZone } from "@/lib/store-timezone";

import Link from "next/link";
import { Bell, BellOff, RefreshCw } from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent } from "react";
import { BillingError, broadcastStoreCatalogueChange, formatInr, orderRequest, useOrderUpdates, type OrderStatus, type UpdateScope } from "@/lib/billing-client";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Candidate } from "@/components/inventory-model";

type QueueOrder = {
  customer_name: string | null; customer_mobile: string | null; customer_notes: string | null;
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

const button = "min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const primary = `${button} bg-primary text-primary-foreground`;
const field = "min-h-11 min-w-0 rounded-lg border border-input bg-card px-3 py-2";

const statusLabels: Record<OrderStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Pending",
  PROCESSING: "Claimed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function shortId(id: string) {
  return id.slice(0, 8).toUpperCase();
}

function waitingTime(timestamp: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(timestamp)) / 60_000));
  if (minutes < 1) return "Just arrived";
  if (minutes < 60) return `${minutes} min waiting`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m waiting`;
}

export function BillingCounter({ storeId, userId, isAdmin, timeZone }: { storeId: string; userId: string; isAdmin: boolean; timeZone: string }) {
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
  const [clock, setClock] = useState(0);
  const [newOrders, setNewOrders] = useState("");
  const [searching, setSearching] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const previouslySeen = useRef<Set<string> | null>(null);
  const refreshSequence = useRef(0);
  const detailSequence = useRef(0);
  const searchSequence = useRef(0);
  const actionInFlight = useRef(false);
  const signingOut = useRef(false);
  const catalogueInput = useRef<HTMLInputElement>(null);
  const storageKey = `superapp:billing:${storeId}:${userId}`;
  const order = queue.find((entry) => entry.id === selected) ?? otherOrders.find((entry) => entry.id === selected);
  const ownsClaim = order?.status === "PROCESSING" && order.claimed_by === userId;
  const canRelease = order?.status === "PROCESSING" && (ownsClaim || isAdmin);
  const reviewed = review?.order_id === selected && review.version === order?.version;
  let finalizeHint = "";
  if (busy) finalizeHint = "Saving the current action…";
  else if (pending) finalizeHint = "Retry the pending action before continuing.";
  else if (order?.status === "SUBMITTED") finalizeHint = "Claim this order to edit items and finalize the bill.";
  else if (order?.status === "PROCESSING" && !ownsClaim) finalizeHint = "Another biller has claimed this order.";
  else if (!reviewed || !review) finalizeHint = "Load current order details to review the bill.";
  else if (editing) finalizeHint = "Save your item changes before finalizing.";
  else if (!review.items.length) finalizeHint = "Add at least one item.";
  else if (review.items.some((item) => !item.available)) finalizeHint = "Adjust the items with stock warnings.";
  else if (!confirmed) finalizeHint = "Confirm the current prices and total.";
  const readyToFinalize = Boolean(ownsClaim && !finalizeHint);
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: storeTimeZone(timeZone) }),
    [timeZone],
  );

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

  async function refresh(page = historyPage, scope: UpdateScope = "all") {
    if (signingOut.current) return;
    if (scope === "catalogue") {
      if (selected && !editing && !actionInFlight.current && !pending) {
        void loadReview(selected);
      }
      return;
    }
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
    const ordersForStore = () => supabase.from("orders").select("id,helper_name,customer_name,customer_mobile,customer_notes,status,version,claimed_by,submitted_at,estimated_total:estimated_total::text,item_count")
      .eq("store_id", storeId);
    const [orders, invoices, other] = await Promise.all([
      ordersForStore().in("status", ["SUBMITTED", "PROCESSING"]).order("submitted_at").limit(200),
      supabase.from("invoices").select("id,created_at,total:total::text,order_id").eq("store_id", storeId)
        .order("created_at", { ascending: false }).order("id").range(page * 50, page * 50 + 50),
      isAdmin ? ordersForStore().in("status", ["DRAFT", "CANCELLED"]).order("updated_at", { ascending: false }).limit(50) : null,
    ]);
    if (signingOut.current || sequence !== refreshSequence.current) return;
    setQueueLoading(false);
    if (orders.error || invoices.error || other?.error) {
      setQueueError("Could not refresh billing. Your current view is still available.");
      return;
    }
    const next = orders.data as QueueOrder[];
    const arrivals = previouslySeen.current
      ? next.filter((entry) => entry.status === "SUBMITTED" && !previouslySeen.current?.has(entry.id))
      : [];
    if (arrivals.length) {
      setNewOrders(arrivals.length === 1 ? `New order #${shortId(arrivals[0].id)}` : `${arrivals.length} new orders`);
      if (sound) playNotification();
    }
    previouslySeen.current = new Set(next.map((entry) => entry.id));
    setQueue(next);
    setOtherOrders((other?.data ?? []) as QueueOrder[]);
    setHistory(invoices.data as Invoice[]);
    setHistoryPage(page);
    setQueueError("");
    const latest = [...next, ...(other?.data ?? [])].find((entry) => entry.id === selected);
    if (latest && ((order && latest.version !== order.version) || scope === "all") && !editing && !actionInFlight.current && !pending) {
      void loadReview(latest.id);
    }
  }

  useOrderUpdates(storeId, (scope) => void refresh(historyPage, scope));

  const refreshFromKeyboard = useEffectEvent(() => void refresh());
  useEffect(() => {
    const updateClock = () => setClock(Date.now());
    updateClock();
    const interval = window.setInterval(updateClock, 15_000);
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      if (event.defaultPrevented || event.repeat || !event.altKey || event.ctrlKey || event.metaKey ||
          (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]"))) return;
      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        refreshFromKeyboard();
      }
      if (event.key === "/" && catalogueInput.current) {
        event.preventDefault();
        catalogueInput.current.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    const stopPersisting = () => {
      signingOut.current = true;
      ++detailSequence.current;
      ++searchSequence.current;
      setPending(undefined);
    };
    window.addEventListener("superapp:sign-out", stopPersisting);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("superapp:sign-out", stopPersisting);
    };
  }, []);

  async function loadReview(id: string) {
    const sequence = ++detailSequence.current;
    ++searchSequence.current;
    setSearching(false);
    setMatches([]);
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
    setInvoiceId("");
    setNewOrders("");
    setError("");
    setReason("");
    setMatches([]);
    void loadReview(entry.id);
  }

  async function act(action: Action) {
    if (signingOut.current || actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true);
    setError("");
    setInvoiceId("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(action));
      setPending(action);
      const result = await orderRequest<{ invoice_id?: string }>(action);
      if (signingOut.current) return;
      localStorage.removeItem(storageKey);
      setPending(undefined);
      if (result.invoice_id) {
        setInvoiceId(result.invoice_id);
        void broadcastStoreCatalogueChange(storeId);
      }
      if (result.invoice_id || action.action === "CANCEL") {
        setSelected("");
        setReview(undefined);
      } else if (action.orderId) {
        await loadReview(action.orderId);
      }
    } catch (cause) {
      if (signingOut.current) return;
      setError(cause instanceof BillingError ? cause.message : "This browser could not store or clear the pending billing action.");
      if (cause instanceof BillingError && !cause.uncertain) {
        localStorage.removeItem(storageKey);
        setPending(undefined);
        if ((cause.code === "PRICE_CHANGED" || cause.code === "INSUFFICIENT_STOCK") && action.orderId) {
          await loadReview(action.orderId);
        }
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
    setSearching(true);
    try {
      const results = await orderRequest<Candidate[]>({ query: query.trim() });
      if (sequence !== searchSequence.current) return;
      setMatches(results);
      if (!results.length) setError("No matching products found.");
    } catch (cause) {
      if (sequence === searchSequence.current) setError((cause as Error).message);
    } finally {
      if (sequence === searchSequence.current) setSearching(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Billing counter</h1>
        <div className="flex flex-wrap gap-2">
          <button className={`${button} inline-flex items-center gap-2`} aria-keyshortcuts="Alt+R" title="Refresh queue (Alt+R)" onClick={() => void refresh()}>
            <RefreshCw className="size-4" aria-hidden /> Refresh queue
          </button>
          <button className={`${button} inline-flex items-center gap-2`} aria-pressed={sound} onClick={async () => {
            if (sound) { setSound(false); return; }
            try {
              audio.current ??= new AudioContext();
              await audio.current.resume();
              setSound(true);
              playNotification();
            } catch { setError("Notification sound is unavailable."); }
          }}>{sound ? <BellOff className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}{sound ? "Mute new orders" : "Enable order sound"}</button>
        </div>
      </header>
      {queueError && <p role="status" className="text-destructive">{queueError}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {pending && <div className="flex items-center gap-3 rounded-lg border p-3">
        <p>A billing action is pending. Retry it with its original request ID.</p>
        <button className={primary} disabled={busy} onClick={() => void act(pending)}>Retry action</button>
      </div>}
      {invoiceId && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-emerald-950">
        <span>Invoice #{shortId(invoiceId)} finalized.</span>
        <Link className={primary} href={`/billing/invoices/${invoiceId}`}>View digital bill</Link>
      </div>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)_minmax(0,21rem)]">
        <section id="queue" className="scroll-mt-24 rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 text-lg font-semibold">Incoming orders <span className="ml-1 text-sm font-normal text-muted-foreground">{queue.length}</span></h2>
          <p role="status" className={newOrders ? "mb-3 rounded-md bg-secondary px-2 py-1 text-sm font-semibold" : "sr-only"}>{newOrders}</p>
          {queueLoading && <p role="status" className="text-muted-foreground">Loading orders…</p>}
          {!queueLoading && !queueError && !queue.length && <p className="text-muted-foreground">No orders waiting for billing.</p>}
          <ul className="space-y-2 lg:max-h-[65vh] lg:overflow-y-auto">
            {queue.map((entry) => <li key={entry.id}>
              <button type="button" aria-pressed={selected === entry.id} disabled={busy || !!pending}
                className="w-full rounded-lg border border-border p-3 text-left aria-pressed:bg-secondary disabled:opacity-60"
                onClick={() => select(entry)}>
                <span className="flex flex-wrap items-center justify-between gap-x-2 font-semibold">
                  <span title={entry.id}>{entry.customer_name || "Walk-in"} · #{shortId(entry.id)}</span><span>{formatInr(entry.estimated_total)}</span>
                </span>
                <span className="block break-words text-sm">{entry.helper_name} · {entry.item_count} {entry.item_count === 1 ? "product" : "products"}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {statusLabels[entry.status]}{entry.claimed_by === userId ? " · Claimed by you" : ""}
                  {entry.submitted_at && clock > 0 && <span title={dateFormat.format(new Date(entry.submitted_at))}> · {waitingTime(entry.submitted_at, clock)}</span>}
                </span>
              </button>
            </li>)}
          </ul>
        </section>
        <section className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
          <h2 className="text-lg font-semibold">Order review</h2>
          {!order && <p className="text-muted-foreground">Select an incoming order to review it.</p>}
          {order && <>
            <p className="font-semibold">{order.customer_name || "Walk-in customer"}{order.customer_mobile && ` · ${order.customer_mobile}`}</p>
            {order.customer_notes && <p className="whitespace-pre-wrap break-words text-sm">{order.customer_notes}</p>}
            <p className="break-words text-sm text-muted-foreground">Order <span title={order.id}>#{shortId(order.id)}</span> · {order.helper_name}</p>
            <p aria-live="polite" className={readyToFinalize ? "text-sm font-semibold text-emerald-800" : "text-sm font-semibold"}>
              {readyToFinalize ? "Ready to finalize" : statusLabels[order.status]}
            </p>
            <div className="flex flex-wrap gap-2">
              {order.status === "SUBMITTED" && <button className={primary} disabled={busy || !!pending} onClick={() => transition("CLAIM")}>Claim order</button>}
              {canRelease && <button className={button} disabled={busy || !!pending} onClick={() => transition("RELEASE")}>Release order</button>}
              <button className={button} disabled={busy || !!pending} onClick={() => void loadReview(order.id)}>Refresh order details</button>
            </div>
            {reviewLoading && <p role="status" className="text-muted-foreground">Loading order details…</p>}
            {!reviewLoading && !reviewed && <p className="text-muted-foreground">Load current order details before billing.</p>}
            {reviewed && review && <>
              {review.price_changed && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Catalogue pricing changed since submission. Check the current prices before billing.</p>}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-2 py-2">Product</th>
                      <th scope="col" className="px-2 py-2">Qty</th>
                      <th scope="col" className="px-2 py-2 text-right">{editing ? "Actions" : "Total"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {editing ? items.map((item) => <tr key={item.product_id}>
                      <td className="px-2 py-2 font-medium">{item.label}</td>
                      <td className="px-2 py-2">
                        <input aria-label={`Quantity for ${item.label}`} className={`${field} w-20`} inputMode={item.sellingUnit === "pc" ? "numeric" : "decimal"}
                          value={item.quantity} onChange={(event) => setItems(items.map((line) => line.product_id === item.product_id ? { ...line, quantity: event.target.value } : line))} />
                        <span className="ml-1">{item.sellingUnit}</span>
                      </td>
                      <td className="px-2 py-2 text-right"><button className={button} onClick={() => setItems(items.filter((line) => line.product_id !== item.product_id))}>Remove</button></td>
                    </tr>) : review.items.map((item) => <tr key={item.product_id}>
                      <td className="px-2 py-2">
                        <div className="break-words font-medium">{[item.brand, item.product_name, item.variant].filter(Boolean).join(" · ")}</div>
                        <div className="break-all text-xs text-muted-foreground">{item.sku_code}</div>
                        {!item.available && <div className="mt-1 text-xs font-medium text-destructive">Stock unavailable or insufficient ({item.stock_quantity} {item.selling_unit})</div>}
                      </td>
                      <td className="px-2 py-2">{item.quantity} {item.selling_unit}</td>
                      <td className="px-2 py-2 text-right">
                        <div className="font-semibold">{formatInr(item.line_total)}</div>
                        <div className="text-xs text-muted-foreground">{formatInr(item.unit_price)} / {item.selling_unit}</div>
                        {item.submitted_unit_price != null && formatInr(item.submitted_unit_price) !== formatInr(item.unit_price) &&
                          <div className="text-xs text-amber-800">Was {formatInr(item.submitted_unit_price)}</div>}
                      </td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
              {editing ? <>
                <form className="flex flex-wrap gap-2" onSubmit={search}>
                  <input ref={catalogueInput} className={`${field} grow`} aria-label="Search catalogue" aria-keyshortcuts="Alt+/" placeholder="Product name or SKU" value={query} onChange={(event) => setQuery(event.target.value)} required />
                  <button disabled={searching || !query.trim()} className={button}>{searching ? "Searching…" : "Search catalogue"}</button>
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
              </> : ownsClaim && <button className={button} disabled={busy || !!pending}
                onClick={() => { setEditing(true); setConfirmed(false); }}>Edit products</button>}
            </>}
            {(canRelease || order.status === "SUBMITTED" || (isAdmin && order.status === "DRAFT")) && <form className="flex flex-wrap gap-2 border-t border-border pt-3"
              onSubmit={(event) => { event.preventDefault(); transition("CANCEL"); }}>
              <input className={field} aria-label="Cancellation reason" placeholder="Cancellation reason" required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
              <button className={button} disabled={busy || !!pending || !reason.trim()}>Cancel order</button>
            </form>}
          </>}
        </section>
        <aside className="space-y-3 rounded-xl border border-border bg-card p-4 lg:col-start-2 xl:col-start-auto xl:sticky xl:top-6">
          <h2 className="text-lg font-semibold">Bill summary</h2>
          {!reviewed || !review || !order ? <p className="text-sm text-muted-foreground">
            {order ? (reviewLoading ? "Loading the current total…" : "Current total unavailable.") : "Select an order to see its total."}
          </p> : <>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2"><dt>Subtotal</dt><dd>{formatInr(review.subtotal)}</dd></div>
              <div className="flex justify-between gap-2"><dt>Tax</dt><dd>{formatInr(review.tax_total)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-2 text-lg font-semibold"><dt>Total</dt><dd>{formatInr(review.total)}</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground">Catalogue prices {review.prices_include_tax ? "include" : "exclude"} configured taxes.</p>
          </>}
          {order && (order.status === "SUBMITTED" || order.status === "PROCESSING") && <div className="space-y-2">
            {ownsClaim && reviewed && !editing && <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={confirmed} disabled={busy || !!pending} onChange={(event) => setConfirmed(event.target.checked)} />
              Confirm current prices and total
            </label>}
            {finalizeHint && <p id="finalize-hint" className="text-sm text-muted-foreground">{finalizeHint}</p>}
            {ownsClaim && <button className={`${primary} w-full`} disabled={!readyToFinalize}
              aria-describedby={finalizeHint ? "finalize-hint" : undefined}
              onClick={() => {
                if (!readyToFinalize || !review) return;
                void act({ operation: "FINALIZE_INVOICE", key: crypto.randomUUID(), orderId: order.id,
                  expectedVersion: review.version, priceToken: review.price_token });
              }}>Finalize invoice</button>}
          </div>}
        </aside>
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
      <section id="invoices" className="scroll-mt-24 rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 text-lg font-semibold">Completed invoices</h2>
        {!history.length && <p className="text-muted-foreground">No completed invoices.</p>}
        <ul className="divide-y divide-border">
          {history.slice(0, 50).map((invoice) => <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span><strong title={invoice.id}>Invoice #{shortId(invoice.id)}</strong> · {dateFormat.format(new Date(invoice.created_at))} · {formatInr(invoice.total)} · Order #{shortId(invoice.order_id)}</span>
            <Link className={`${button} inline-flex items-center`} href={`/billing/invoices/${invoice.id}`}>Open invoice</Link>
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
