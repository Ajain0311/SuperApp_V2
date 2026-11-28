"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { productLabel } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
import { BillingError, formatInr, orderRequest, useOrderUpdates, type OrderResult } from "@/lib/billing-client";
import { applyBasketChanges, estimatedTotal, validQuantity, type BasketItem } from "./basket";
import { findProducts, readBasket, readOwnOrders, type SavedOrder } from "./helper-order-data";
import { HelperVoicePreview, type VoiceOrderChange, type VoiceOrderProduct } from "./voice-preview";

type OrderMutation = {
  key: string;
} & ({
  operation: "SAVE_ORDER";
  orderId: string | null;
  expectedVersion: number | null;
  items: { product_id: string; quantity: string }[];
  submit: boolean;
} | {
  operation: "TRANSITION_ORDER";
  action: "CANCEL";
  orderId: string;
  expectedVersion: number;
  reason: string;
});

type Draft = {
  localId: string;
  orderId: string | null;
  version: number | null;
  createdAt: string;
  items: BasketItem[];
  pending?: OrderMutation;
};

const primary = "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const input = "min-h-11 min-w-0 rounded-lg border bg-background px-3 py-2";

function orderLabel(id: string) {
  return `#${id.slice(0, 8).toUpperCase()}`;
}

function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function ManualSearch({ storeId, onApply }: { storeId: string; onApply: (changes: VoiceOrderChange[]) => string | undefined }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<VoiceOrderProduct[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searching || !query.trim()) return;
    setSearching(true);
    setResults(null);
    setError("");
    setNotice("");
    try {
      setResults(await findProducts(storeId, query.trim()));
    } catch (err) {
      setError(message(err, "Could not search the catalogue."));
    } finally {
      setSearching(false);
    }
  }

  function add(product: VoiceOrderProduct) {
    const result = onApply([{ action: "ADD", product, quantity: "1" }]);
    setError(result ?? "");
    setNotice(result ? "" : `Added ${productLabel(product)}.`);
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">Find products</h2>
      <form onSubmit={search} className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 gap-1 text-sm">
          Product name, SKU, or barcode
          <input className={input} value={query} onChange={(event) => setQuery(event.target.value)}
            maxLength={200} type="search" required disabled={searching} />
        </label>
        <button className={secondary} disabled={searching || !query.trim()}>{searching ? "Searching…" : "Search"}</button>
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {results?.length === 0 && <p className="text-sm">No available catalogue matches.</p>}
      {results?.length ? (
        <ul className="divide-y">
          {results.map((product) => (
            <li key={product.product_id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">{productLabel(product)}</p>
                <p className="break-words text-sm text-muted-foreground">
                  {product.sku_code} · {product.selling_price == null ? "—" : formatInr(product.selling_price)} per {product.selling_unit}
                  {product.quantity_on_hand != null && ` · ${product.quantity_on_hand} in stock`}
                </p>
              </div>
              <button type="button" className={secondary} onClick={() => add(product)} aria-label={`Add ${productLabel(product)}`}>Add</button>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

export function HelperOrders({ storeId, userId }: { storeId: string; userId: string }) {
  const storageKey = `superapp:helper-orders:${storeId}:${userId}:`;
  const draftsRef = useRef<Record<string, Draft>>({});
  const activeRequests = useRef(new Set<string>());
  const refreshSequence = useRef(0);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [orders, setOrders] = useState<SavedOrder[]>([]);
  const [pricesIncludeTax, setPricesIncludeTax] = useState<boolean | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [serverItems, setServerItems] = useState<{ orderId: string; version: number; items: BasketItem[] }>();
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailAttempt, setDetailAttempt] = useState(0);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<Record<string, { text: string; error: boolean }>>({});
  const [cancelReason, setCancelReason] = useState("");
  const [showCancel, setShowCancel] = useState(false);

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    try {
      const data = await readOwnOrders(storeId, userId);
      if (sequence !== refreshSequence.current) return;
      setOrders(data.orders);
      setPricesIncludeTax(data.pricesIncludeTax);
      setSyncError("");
    } catch (error) {
      if (sequence === refreshSequence.current) setSyncError(message(error, "Could not refresh orders."));
    } finally {
      if (sequence === refreshSequence.current) setLoading(false);
    }
  }, [storeId, userId]);

  useOrderUpdates(storeId, refresh);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const recovered: Record<string, Draft> = {};
        for (let index = 0; index < localStorage.length; index++) {
          const key = localStorage.key(index);
          if (!key?.startsWith(storageKey)) continue;
          try {
            const draft = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
            if (draft && key === storageKey + draft.localId && Array.isArray(draft.items)) recovered[draft.localId] = draft;
          } catch {
            setStorageError("A local draft could not be read.");
          }
        }
        draftsRef.current = recovered;
        setDrafts(recovered);
      } catch {
        setStorageError("Drafts cannot be stored on this device. Keep this page open while editing.");
      }
      setStorageReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  function saveLocal(draft: Draft) {
    draftsRef.current = { ...draftsRef.current, [draft.localId]: draft };
    setDrafts(draftsRef.current);
    try {
      localStorage.setItem(storageKey + draft.localId, JSON.stringify(draft));
    } catch {
      setStorageError("This device could not keep a copy of the draft. Keep this page open until saving is confirmed.");
    }
  }

  function removeLocal(id: string) {
    const next = { ...draftsRef.current };
    delete next[id];
    draftsRef.current = next;
    setDrafts(next);
    try {
      localStorage.removeItem(storageKey + id);
    } catch {
      setStorageError("This device could not remove the local copy of the draft.");
    }
  }

  function select(id: string) {
    setSelectedId(id);
    setShowCancel(false);
    setCancelReason("");
  }

  function newDraft() {
    const localId = crypto.randomUUID();
    saveLocal({ localId, orderId: null, version: null, createdAt: new Date().toISOString(), items: [] });
    select(localId);
  }

  const local = drafts[selectedId];
  const remote = orders.find((order) => order.id === (local?.orderId ?? selectedId));
  const remoteId = remote?.id;
  const remoteVersion = remote?.version;
  const remoteStatus = remote?.status;

  useEffect(() => {
    if (!remoteId || remoteVersion === undefined || (local && remoteStatus === "DRAFT")) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingDetail(true);
      setDetailError("");
      try {
        const items = await readBasket(storeId, remoteId);
        if (active) setServerItems({ orderId: remoteId, version: remoteVersion, items });
      } catch (error) {
        if (active) setDetailError(message(error, "Could not load the order."));
      } finally {
        if (active) setLoadingDetail(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [detailAttempt, local, remoteId, remoteStatus, remoteVersion, storeId]);

  const hasServerDetails = Boolean(serverItems && serverItems.orderId === remoteId && serverItems.version === remoteVersion);
  const currentDraft = local ?? (remote?.status === "DRAFT" && hasServerDetails ? {
    localId: remote.id, orderId: remote.id, version: remote.version, createdAt: remote.created_at, items: serverItems!.items,
  } : undefined);
  const stale = Boolean(local?.version && remote && remote.version > local.version && !local.pending);
  const canEdit = Boolean(currentDraft && (!remote || remote.status === "DRAFT") && !currentDraft.pending && !stale && !busy[selectedId]);
  const items = (remote && remote.status !== "DRAFT" && hasServerDetails)
    ? serverItems!.items
    : currentDraft?.items ?? (hasServerDetails ? serverItems!.items : []);
  const catalogueAmount = items.length ? estimatedTotal(items) : null;
  const estimate = pricesIncludeTax === false && items.length ? estimatedTotal(items, false) : catalogueAmount;
  const estimateIncludesTax = pricesIncludeTax === true || (pricesIncludeTax === false && estimate !== null);
  const displayedEstimate = estimate ?? catalogueAmount;
  const localOrderIds = new Set(Object.values(drafts).map((draft) => draft.orderId));
  const activeDrafts = Object.values(drafts).filter((draft) =>
    draft.pending || !draft.orderId || !orders.some((order) => order.id === draft.orderId && order.status !== "DRAFT"));
  const savedDrafts = orders.filter((order) => order.status === "DRAFT" && !localOrderIds.has(order.id));
  const history = orders.filter((order) => order.status !== "DRAFT");

  function apply(changes: VoiceOrderChange[]) {
    if (!canEdit || !currentDraft) return "Choose an editable draft before changing products.";
    const draft = draftsRef.current[currentDraft.localId] ?? currentDraft;
    const result = applyBasketChanges(draft.items, changes);
    if (!result.items) return result.error;
    saveLocal({ ...draft, items: result.items });
    return undefined;
  }

  function editQuantity(productId: string, quantity: string) {
    if (!canEdit || !currentDraft) return;
    const draft = draftsRef.current[currentDraft.localId] ?? currentDraft;
    saveLocal({
      ...draft,
      items: draft.items.map((line) => line.product.product_id === productId ? { ...line, quantity } : line),
    });
  }

  function status(id: string, text: string, error = false) {
    setMessages((previous) => ({ ...previous, [id]: { text, error } }));
  }

  async function send(draft: Draft, request: OrderMutation) {
    if (activeRequests.current.has(draft.localId)) return;
    activeRequests.current.add(draft.localId);
    setBusy((previous) => ({ ...previous, [draft.localId]: true }));
    status(draft.localId, "");
    saveLocal({ ...draft, pending: request });
    try {
      const result = await orderRequest<OrderResult>(request);
      refreshSequence.current++;
      setOrders((previous) => {
        const known = previous.find((order) => order.id === result.order_id);
        if (known && known.version > result.version) return previous;
        return [{
          id: result.order_id, version: result.version, status: result.status,
          created_at: known?.created_at ?? draft.createdAt,
          submitted_at: result.status === "SUBMITTED" ? known?.submitted_at ?? new Date().toISOString() : known?.submitted_at ?? null,
          cancellation_reason: request.operation === "TRANSITION_ORDER" ? request.reason : known?.cancellation_reason ?? null,
        }, ...previous.filter((order) => order.id !== result.order_id)];
      });
      if (result.status === "DRAFT") {
        saveLocal({ ...draft, orderId: result.order_id, version: result.version, pending: undefined });
        status(draft.localId, "Draft saved.");
      } else {
        removeLocal(draft.localId);
        setSelectedId((selected) => selected === draft.localId ? result.order_id : selected);
        status(result.order_id, result.status === "CANCELLED" ? "Order cancelled." : "Order sent to billing.");
      }
      void refresh();
    } catch (error) {
      if (error instanceof BillingError && !error.uncertain) {
        saveLocal({ ...draft, pending: undefined });
        status(draft.localId, error.message, true);
        void refresh();
      } else {
        status(draft.localId, "The order could not be confirmed. Retry the same request when connected.", true);
      }
    } finally {
      activeRequests.current.delete(draft.localId);
      setBusy((previous) => ({ ...previous, [draft.localId]: false }));
    }
  }

  function save(submit: boolean) {
    if (!canEdit || !currentDraft || !items.length) return;
    if (items.some(({ product, quantity }) => !validQuantity(quantity, product.selling_unit))) {
      status(currentDraft.localId, "Check quantities. Use whole pieces or up to three decimal places for loose goods.", true);
      return;
    }
    void send(currentDraft, {
      operation: "SAVE_ORDER", key: currentDraft.orderId ? crypto.randomUUID() : currentDraft.localId,
      orderId: currentDraft.orderId, expectedVersion: currentDraft.version, submit,
      items: items.map(({ product, quantity }) => ({ product_id: product.product_id, quantity })),
    });
  }

  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || !currentDraft) return;
    if (!currentDraft.orderId || currentDraft.version === null) {
      removeLocal(currentDraft.localId);
      select("");
      return;
    }
    const reason = cancelReason.trim();
    if (!reason) return;
    void send(currentDraft, {
      operation: "TRANSITION_ORDER", action: "CANCEL", key: crypto.randomUUID(),
      orderId: currentDraft.orderId, expectedVersion: currentDraft.version, reason,
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Customer orders</h1>
        <button className={primary} type="button" disabled={!storageReady} onClick={newDraft}>New order</button>
      </header>
      {storageError && <p role="alert" className="text-sm text-destructive">{storageError}</p>}
      {syncError && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">{syncError}</p>
          <button className={secondary} type="button" onClick={() => void refresh()}>Refresh orders</button>
        </div>
      )}
      <Card className="space-y-2">
        <h2 className="font-semibold">Drafts</h2>
        {loading && <p role="status" className="text-sm">Loading saved orders…</p>}
        {!loading && !activeDrafts.length && !savedDrafts.length && <p className="text-sm">No drafts yet.</p>}
        <div className="flex flex-wrap gap-2">
          {activeDrafts.map((draft) => (
            <button type="button" key={draft.localId} onClick={() => select(draft.localId)}
              aria-pressed={selectedId === draft.localId} className={selectedId === draft.localId ? primary : secondary}>
              {orderLabel(draft.orderId ?? draft.localId)} · {draft.pending ? "Pending confirmation" : `${draft.items.length} products`}
            </button>
          ))}
          {savedDrafts.map((draft) => (
            <button type="button" key={draft.id} onClick={() => select(draft.id)} aria-pressed={selectedId === draft.id}
              className={selectedId === draft.id ? primary : secondary}>{orderLabel(draft.id)}</button>
          ))}
        </div>
      </Card>
      {selectedId && (currentDraft || remote) && (
        <Card className="space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Order {orderLabel(remote?.id ?? currentDraft!.orderId ?? selectedId)}</h2>
            <p className="rounded-lg bg-muted px-2 py-1 text-sm capitalize">{(remote?.status ?? "DRAFT").toLowerCase()}</p>
          </header>
          {remote?.cancellation_reason && <p className="text-sm">Reason for cancellation: {remote.cancellation_reason}</p>}
          {loadingDetail && !hasServerDetails && !canEdit && <p role="status" className="text-sm">Loading order details…</p>}
          {detailError && !hasServerDetails && !canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-destructive">{detailError}</p>
              <button className={secondary} type="button" onClick={() => setDetailAttempt((attempt) => attempt + 1)}>Retry details</button>
            </div>
          )}
          {messages[selectedId]?.text && (
            <p role={messages[selectedId].error ? "alert" : "status"} className={messages[selectedId].error ? "text-sm text-destructive" : "text-sm"}>
              {messages[selectedId].text}
            </p>
          )}
          {stale && remote?.status === "DRAFT" && (
            <div className="space-y-2">
              <p role="alert" className="text-sm">This draft changed on another device. Load the saved draft to continue.</p>
              <button className={secondary} type="button" onClick={() => { removeLocal(selectedId); select(remote.id); }}>Load saved draft</button>
            </div>
          )}
          {canEdit && !items.length && <p className="text-sm">Add products by voice or search.</p>}
          {!!items.length && (
            <ul className="divide-y">
              {items.map(({ product, quantity }) => {
                const quantityValid = validQuantity(quantity, product.selling_unit);
                return (
                  <li className="grid gap-2 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center" key={product.product_id}>
                    <div className="min-w-0">
                      <p className="font-medium">{productLabel(product)}</p>
                      <p className="break-words text-sm text-muted-foreground">{product.sku_code}
                        {canEdit && ` · ${product.selling_price == null ? "—" : formatInr(product.selling_price)} per ${product.selling_unit}`}
                      </p>
                      {canEdit && product.quantity_on_hand != null && (
                        <p className="text-sm text-muted-foreground">In stock when checked: {product.quantity_on_hand} {product.selling_unit}</p>
                      )}
                    </div>
                    {canEdit ? (
                      <>
                        <label className="flex items-center gap-2 text-sm">
                          Quantity ({product.selling_unit})
                          <input className={`${input} w-24`} aria-label={`Quantity for ${productLabel(product)}`}
                            value={quantity} inputMode={product.selling_unit === "pc" ? "numeric" : "decimal"}
                            aria-invalid={!quantityValid} maxLength={16} onChange={(event) => editQuantity(product.product_id, event.target.value)} />
                        </label>
                        <button type="button" className={secondary} aria-label={`Remove ${productLabel(product)}`}
                          onClick={() => apply([{ action: "REMOVE", product, quantity: null }])}>Remove</button>
                      </>
                    ) : <p className="text-sm">{quantity} {product.selling_unit}</p>}
                  </li>
                );
              })}
            </ul>
          )}
          {(canEdit || currentDraft?.pending) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <div>
                <p className="font-semibold">
                  {estimateIncludesTax ? "Estimated total" : "Estimated catalogue amount"} {displayedEstimate === null ? "—" : formatInr(displayedEstimate)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {pricesIncludeTax === true ? "Catalogue prices include configured tax." : pricesIncludeTax === false
                    ? "Catalogue prices exclude tax. Configured taxes are confirmed at billing."
                    : "Applicable tax is confirmed at billing."} Stock is checked at billing.
                </p>
              </div>
              {currentDraft?.pending ? (
                <button className={primary} type="button" disabled={busy[selectedId]}
                  onClick={() => void send(currentDraft, currentDraft.pending!)}>{busy[selectedId] ? "Sending…" : "Retry pending request"}</button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button className={secondary} type="button" disabled={!items.length || catalogueAmount === null} onClick={() => save(false)}>Save draft</button>
                  <button className={primary} type="button" disabled={!items.length || catalogueAmount === null} onClick={() => save(true)}>Send to billing</button>
                </div>
              )}
            </div>
          )}
          {canEdit && (showCancel ? (
            <form onSubmit={cancel} className="flex flex-wrap items-end gap-2">
              {currentDraft?.orderId ? (
                <label className="grid min-w-0 flex-1 gap-1 text-sm">
                  Cancellation reason
                  <input className={input} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} required maxLength={200} />
                </label>
              ) : <p className="w-full text-sm">Discard this unsaved draft?</p>}
              <button className={secondary} type="button" onClick={() => setShowCancel(false)}>Keep draft</button>
              <button className={secondary} type="submit">Confirm cancellation</button>
            </form>
          ) : <button className={secondary} type="button" onClick={() => setShowCancel(true)}>Cancel draft</button>)}
        </Card>
      )}
      {canEdit && (
        <div key={selectedId} className="grid gap-4 lg:grid-cols-2">
          <ManualSearch storeId={storeId} onApply={apply} />
          <HelperVoicePreview onApply={apply} />
        </div>
      )}
      <Card className="space-y-2">
        <h2 className="font-semibold">Order history</h2>
        {!history.length && !loading && <p className="text-sm">No submitted orders yet.</p>}
        <ul className="divide-y">
          {history.map((order) => (
            <li key={order.id}>
              <button type="button" onClick={() => select(order.id)} aria-pressed={selectedId === order.id}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-md py-2 text-left text-sm hover:bg-muted aria-pressed:bg-muted">
                <span className="font-medium">{orderLabel(order.id)}</span>
                <span className="capitalize">{order.status.toLowerCase()}</span>
                <time dateTime={order.submitted_at ?? order.created_at}>{new Date(order.submitted_at ?? order.created_at).toLocaleString("en-IN")}</time>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
