"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Minus, Plus, Search, Mic, Send } from "lucide-react";
import { productLabel } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
import { FieldMic } from "@/components/field-mic";
import { BillingError, formatInr, orderRequest, useOrderUpdates, type OrderResult, type UpdateScope } from "@/lib/billing-client";
import { applyBasketChanges, estimatedTotal, stepQuantity, validQuantity, type BasketItem } from "./basket";
import { findProducts, readBasket, readOwnOrders, type SavedOrder } from "./helper-order-data";
import { assessStock, localMatches, syncHelperCatalogue, type CatalogueEntry } from "@/lib/helper-search";
import { HelperVoicePreview, type VoiceOrderChange, type VoiceOrderProduct } from "./voice-preview";

type Customer = { name: string; mobile: string; notes: string };
const walkIn: Customer = { name: "", mobile: "", notes: "" };

type OrderMutation = {
  key: string;
} & ({
  operation: "SAVE_ORDER";
  orderId: string | null;
  expectedVersion: number | null;
  items: { product_id: string; quantity: string }[];
  submit: boolean;
  customer?: Customer;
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
  customer?: Customer;
  pending?: OrderMutation;
};

const primary = "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const input = "min-h-11 min-w-0 rounded-lg border bg-background px-3 py-2";
const statusLabel: Record<SavedOrder["status"], string> = {
  DRAFT: "Draft",
  SUBMITTED: "Sent to counter",
  PROCESSING: "At counter",
  COMPLETED: "Billed",
  CANCELLED: "Cancelled",
};

function subscribeConnection(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function isOnline() {
  return navigator.onLine;
}

function initiallyOnline() {
  return true;
}

function orderLabel(id: string) {
  return `#${id.slice(0, 8).toUpperCase()}`;
}

function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function ManualSearch({ storeId, onApply, offline, catalogue, basket }: {
  storeId: string;
  onApply: (changes: VoiceOrderChange[]) => string | undefined;
  offline: boolean;
  catalogue: CatalogueEntry[] | null;
  basket: BasketItem[];
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<VoiceOrderProduct[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const searchSeq = useRef(0);
  const basketById = new Map(basket.map((item) => [item.product.product_id, item.quantity]));

  const runSearch = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (offline || !trimmed) return;
    const seq = ++searchSeq.current;
    setSearching(true);
    setError("");
    setNotice("");
    try {
      const matches = catalogue && localMatches(catalogue, trimmed);
      const found = matches?.length ? matches : await findProducts(storeId, trimmed);
      if (seq === searchSeq.current) setResults(found);
    } catch (err) {
      if (seq === searchSeq.current) setError(message(err, "Could not search the catalogue."));
    } finally {
      if (seq === searchSeq.current) setSearching(false);
    }
  }, [offline, storeId, catalogue]);

  useEffect(() => {
    const trimmed = query.trim();
    ++searchSeq.current;
    if (offline || trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, catalogue && localMatches(catalogue, trimmed).length ? 0 : 250);
    return () => window.clearTimeout(timer);
  }, [offline, query, runSearch, catalogue]);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runSearch(query);
  }

  function add(product: VoiceOrderProduct) {
    const inBasket = basketById.get(product.product_id) ?? 0;
    const stock = assessStock(product, "1", inBasket);
    if (stock.outOfStock || stock.insufficient) {
      setError(`Requested: 1 ${product.selling_unit}${stock.inBasket > 0 ? ` (+ ${stock.inBasket} in basket)` : ""} · Available: ${stock.available ?? 0} ${product.selling_unit} · Insufficient stock.`);
      setNotice("");
      return;
    }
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
          <input className={input} value={query} onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            if (next.trim().length < 2) {
              ++searchSeq.current;
              setResults(null);
              setSearching(false);
            }
          }} maxLength={200} type="search" required />
        </label>
        <FieldMic label="product search" disabled={offline} onFill={setQuery} />
        <button className={secondary} disabled={offline || searching || !query.trim()}>{searching ? "Searching…" : "Search"}</button>
      </form>
      {offline && <p className="text-sm text-muted-foreground">Reconnect to search for more products.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {results?.length === 0 && <p className="text-sm">No available catalogue matches.</p>}
      {results?.length ? (
        <ul className="divide-y">
          {results.map((product) => {
            const stock = assessStock(product, "1", basketById.get(product.product_id) ?? 0);
            return (
              <li key={product.product_id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="font-medium">{productLabel(product)}</p>
                  <p className="break-words text-sm text-muted-foreground">
                    {product.sku_code} · {product.selling_price == null ? "—" : formatInr(product.selling_price)} per {product.selling_unit}
                    {product.quantity_on_hand != null && (
                      <span className={stock.outOfStock ? "ml-1 font-semibold text-destructive" : undefined}>
                        {stock.outOfStock ? " · Out of stock" : ` · ${product.quantity_on_hand} in stock`}
                      </span>
                    )}
                  </p>
                </div>
                <button type="button" className={secondary} disabled={stock.outOfStock || stock.insufficient}
                  onClick={() => add(product)} aria-label={`Add ${productLabel(product)}`}>
                  {stock.outOfStock ? "Out of stock" : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Card>
  );
}

export function HelperOrders({ storeId, userId }: { storeId: string; userId: string }) {
  const online = useSyncExternalStore(subscribeConnection, isOnline, initiallyOnline);
  const storageKey = `superapp:helper-orders:${storeId}:${userId}:`;
  const draftsRef = useRef<Record<string, Draft>>({});
  const signingOut = useRef(false);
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
  const [entryMode, setEntryMode] = useState<"voice" | "search">("voice");
  const [catalogue, setCatalogue] = useState<CatalogueEntry[] | null>(null);
  const [catalogueStale, setCatalogueStale] = useState(false);
  const catalogueSequence = useRef(0);

  const syncDraftProducts = useCallback((entries: CatalogueEntry[]) => {
    const byId = new Map(entries.map((entry) => [entry.product.product_id, entry.product]));
    let changed = false;
    const nextDrafts: Record<string, Draft> = {};
    for (const [id, draft] of Object.entries(draftsRef.current)) {
      if (draft.pending || !draft.items.length) {
        nextDrafts[id] = draft;
        continue;
      }
      const nextItems = draft.items.map((line) => {
        const fresh = byId.get(line.product.product_id);
        if (!fresh) {
          if (line.product.quantity_on_hand !== 0) {
            changed = true;
            return { ...line, product: { ...line.product, quantity_on_hand: 0 } };
          }
          return line;
        }
        if (fresh.selling_price !== line.product.selling_price || fresh.quantity_on_hand !== line.product.quantity_on_hand || fresh.name !== line.product.name) {
          changed = true;
          return { ...line, product: fresh };
        }
        return line;
      });
      nextDrafts[id] = changed ? { ...draft, items: nextItems } : draft;
    }
    if (changed) {
      draftsRef.current = nextDrafts;
      setDrafts(nextDrafts);
    }
  }, []);

  const refreshCatalogue = useCallback(async () => {
    const seq = ++catalogueSequence.current;
    try {
      const synced = await syncHelperCatalogue(storeId);
      if (seq !== catalogueSequence.current) return;
      if (synced.status === "ok") {
        setCatalogue(synced.entries);
        setCatalogueStale(false);
        syncDraftProducts(synced.entries);
      } else if (synced.status === "too_large") {
        setCatalogue(null);
        setCatalogueStale(false);
      } else {
        setCatalogueStale(true);
      }
    } catch {
      if (seq === catalogueSequence.current) setCatalogueStale(true);
    }
  }, [storeId, syncDraftProducts]);

  const refresh = useCallback(async (scope: UpdateScope = "all") => {
    if (scope !== "catalogue") {
      const sequence = ++refreshSequence.current;
      try {
        const data = await readOwnOrders(storeId, userId);
        if (sequence === refreshSequence.current) {
          setOrders(data.orders);
          setPricesIncludeTax(data.pricesIncludeTax);
          setSyncError("");
        }
      } catch (error) {
        if (sequence === refreshSequence.current) setSyncError(message(error, "Could not refresh orders."));
      } finally {
        if (sequence === refreshSequence.current) setLoading(false);
      }
    }
    if (scope === "catalogue" || scope === "all") {
      await refreshCatalogue();
    }
  }, [storeId, userId, refreshCatalogue]);

  useOrderUpdates(storeId, refresh);

  useEffect(() => {
    function stopPersisting() {
      signingOut.current = true;
    }
    window.addEventListener("superapp:sign-out", stopPersisting);
    const timer = window.setTimeout(() => {
      if (signingOut.current) return;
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
        const firstId = Object.keys(recovered)[0];
        if (firstId) {
          setSelectedId((current) => current || firstId);
        } else {
          const localId = crypto.randomUUID();
          const initial: Draft = { localId, orderId: null, version: null, createdAt: new Date().toISOString(), items: [] };
          draftsRef.current = { [localId]: initial };
          setDrafts(draftsRef.current);
          setSelectedId(localId);
        }
      } catch {
        setStorageError("Drafts cannot be stored on this device. Keep this page open while editing.");
      }
      setStorageReady(true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("superapp:sign-out", stopPersisting);
    };
  }, [storageKey]);

  function saveLocal(draft: Draft) {
    if (signingOut.current) return;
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
    setEntryMode("voice");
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
    customer: { name: remote.customer_name ?? "", mobile: remote.customer_mobile ?? "", notes: remote.customer_notes ?? "" },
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

  function editCustomer(field: keyof Customer, value: string) {
    if (!canEdit || !currentDraft) return;
    const draft = draftsRef.current[currentDraft.localId] ?? currentDraft;
    saveLocal({ ...draft, customer: { ...(draft.customer ?? walkIn), [field]: value } });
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
          customer_name: draft.customer?.name ?? known?.customer_name ?? null,
          customer_mobile: draft.customer?.mobile ?? known?.customer_mobile ?? null,
          customer_notes: draft.customer?.notes ?? known?.customer_notes ?? null,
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
        status(result.order_id, result.status === "CANCELLED" ? "Order cancelled." : "Order sent to counter. You can start another order now.");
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
    if (currentDraft.customer?.mobile && !/^\d{10}$/.test(currentDraft.customer.mobile)) {
      status(currentDraft.localId, "Enter a 10-digit mobile number or leave it blank.", true);
      return;
    }
    if (items.some(({ product, quantity }) => !validQuantity(quantity, product.selling_unit))) {
      status(currentDraft.localId, "Check quantities. Use whole pieces or up to three decimal places for loose goods.", true);
      return;
    }
    void send(currentDraft, {
      operation: "SAVE_ORDER", key: currentDraft.orderId ? crypto.randomUUID() : currentDraft.localId,
      orderId: currentDraft.orderId, expectedVersion: currentDraft.version, submit,
      customer: currentDraft.customer,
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
      <header id="new-order" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Customer order</h1>
        <button className={`${primary} min-h-12 gap-2`} type="button" disabled={!storageReady} onClick={newDraft}>
          <Plus size={18} aria-hidden="true" /> {currentDraft ? "New order" : "Next customer"}
        </button>
      </header>
      {!online && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        You’re offline. Keep editing this draft and reconnect to search, use voice, or send the order.
      </p>}
      {storageError && <p role="alert" className="text-sm text-destructive">{storageError}</p>}
      {syncError && online && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">{syncError}</p>
          <button className={secondary} type="button" onClick={() => void refresh()}>Refresh orders</button>
        </div>
      )}
      {catalogueStale && online && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p role="status">Live inventory sync failed — displayed stock and prices may be out of date.</p>
          <button className={secondary} type="button" onClick={() => void refresh("catalogue")}>Refresh catalogue</button>
        </div>
      )}
      <details id="active-drafts" className="scroll-mt-24 space-y-2">
        <summary className="cursor-pointer text-sm font-semibold">Recover or switch drafts ({activeDrafts.length + savedDrafts.length})</summary>
        {loading && <p role="status" className="text-sm">Loading saved orders…</p>}
        {!loading && !activeDrafts.length && !savedDrafts.length && <p className="text-sm">No drafts yet.</p>}
        <div className="flex flex-wrap gap-2">
          {activeDrafts.map((draft) => (
            <button type="button" key={draft.localId} onClick={() => select(draft.localId)}
              aria-pressed={selectedId === draft.localId} className={selectedId === draft.localId ? primary : secondary}>
              {draft.customer?.name || orderLabel(draft.orderId ?? draft.localId)} · {draft.pending ? "Pending confirmation" : `${draft.items.length} products`}
            </button>
          ))}
          {savedDrafts.map((draft) => (
            <button type="button" key={draft.id} onClick={() => select(draft.id)} aria-pressed={selectedId === draft.id}
              className={selectedId === draft.id ? primary : secondary}>{draft.customer_name || orderLabel(draft.id)}</button>
          ))}
        </div>
      </details>
      {canEdit && (
        <div key={selectedId} className="space-y-3">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-semibold">Customer details (optional)</legend>
            {(["name", "mobile", "notes"] as const).map((field) => {
              const label = { name: "Customer name", mobile: "Mobile number", notes: "Customer notes" }[field];
              return <div key={field} className="flex items-end gap-1">
                <label className="grid min-w-0 flex-1 gap-1 text-sm">{label}
                  <input className={input} value={currentDraft?.customer?.[field] ?? ""} type={field === "mobile" ? "tel" : "text"}
                    maxLength={field === "mobile" ? 10 : field === "name" ? 100 : 500}
                    onChange={(event) => editCustomer(field, event.target.value)} />
                </label>
                <FieldMic label={label} kind={field === "mobile" ? "mobile" : undefined} disabled={!online} onFill={(value) => editCustomer(field, value)} />
              </div>;
            })}
          </fieldset>
          <div role="group" aria-label="Add products" className="grid grid-cols-2 gap-2">
            <button type="button" className={`${entryMode === "voice" ? primary : secondary} gap-2`} aria-pressed={entryMode === "voice"}
              onClick={() => setEntryMode("voice")}><Mic size={16} aria-hidden="true" /> Voice entry</button>
            <button type="button" className={`${entryMode === "search" ? primary : secondary} gap-2`} aria-pressed={entryMode === "search"}
              onClick={() => setEntryMode("search")}><Search size={16} aria-hidden="true" /> Find products</button>
          </div>
          <div hidden={entryMode !== "voice"}>
            <HelperVoicePreview onApply={apply} offline={!online} onManual={() => setEntryMode("search")}
              catalogue={catalogue} catalogueStale={catalogueStale} basket={items} />
          </div>
          <div hidden={entryMode !== "search"}>
            <ManualSearch storeId={storeId} onApply={apply} offline={!online} catalogue={catalogue} basket={items} />
          </div>
        </div>
      )}
      {selectedId && (currentDraft || remote) && (
        <Card className="space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold" title={remote?.id ?? currentDraft!.orderId ?? selectedId}>Order {orderLabel(remote?.id ?? currentDraft!.orderId ?? selectedId)}</h2>
            <p className="rounded-lg bg-muted px-2 py-1 text-sm">{statusLabel[remote?.status ?? "DRAFT"]}</p>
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
            <p role={messages[selectedId].error ? "alert" : "status"} className={messages[selectedId].error ? "text-sm text-destructive" : "rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-950"}>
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
                const stockCheck = canEdit ? assessStock(product, quantityValid ? quantity : null, 0) : null;
                const lower = stepQuantity(quantity, product.selling_unit, -1);
                const higher = stepQuantity(quantity, product.selling_unit, 1);
                return (
                  <li className="grid gap-2 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center" key={product.product_id}>
                    <div className="min-w-0">
                      <p className="font-medium">{productLabel(product)}</p>
                      <p className="break-words text-sm text-muted-foreground">{product.sku_code}
                        {canEdit && ` · ${product.selling_price == null ? "—" : formatInr(product.selling_price)} per ${product.selling_unit}`}
                      </p>
                      {canEdit && product.quantity_on_hand != null && (
                        <p className={`text-sm ${stockCheck?.outOfStock || stockCheck?.insufficient ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
                          {stockCheck?.outOfStock
                            ? `Out of stock (0 ${product.selling_unit} available)`
                            : stockCheck?.insufficient
                              ? `Requested: ${quantity} ${product.selling_unit} · Available: ${stockCheck.available} ${product.selling_unit} · Insufficient stock`
                              : `In stock when checked: ${product.quantity_on_hand} ${product.selling_unit}`}
                        </p>
                      )}
                    </div>
                    {canEdit ? (
                      <>
                        <div className="flex flex-wrap items-end gap-1">
                          <button type="button" className={`${secondary} min-w-11 px-2 text-lg`} aria-label={`Decrease quantity for ${productLabel(product)}`}
                            disabled={lower === null} onClick={() => lower && editQuantity(product.product_id, lower)}><Minus size={18} aria-hidden="true" /></button>
                          <label className="grid gap-1 text-xs">
                            Qty ({product.selling_unit})
                            <input className={`${input} w-20 px-2 text-center text-base tabular-nums`} aria-label={`Quantity for ${productLabel(product)}`}
                              value={quantity} inputMode={product.selling_unit === "pc" ? "numeric" : "decimal"}
                              aria-invalid={!quantityValid} maxLength={16} onChange={(event) => editQuantity(product.product_id, event.target.value)} />
                          </label>
                          <FieldMic label={`Quantity for ${productLabel(product)}`} kind="number" unit={product.selling_unit} disabled={!online}
                            onFill={(value) => editQuantity(product.product_id, value)} />
                          <button type="button" className={`${secondary} min-w-11 px-2 text-lg`} aria-label={`Increase quantity for ${productLabel(product)}`}
                            disabled={higher === null} onClick={() => higher && editQuantity(product.product_id, higher)}><Plus size={18} aria-hidden="true" /></button>
                        </div>
                        <button type="button" className={`${secondary} justify-self-start text-destructive`} aria-label={`Remove ${productLabel(product)}`}
                          onClick={() => apply([{ action: "REMOVE", product, quantity: null }])}>Remove</button>
                      </>
                    ) : <p className="text-sm">{quantity} {product.selling_unit}</p>}
                  </li>
                );
              })}
            </ul>
          )}
          {(canEdit || currentDraft?.pending) && (
            <div className="sticky bottom-0 z-10 -mx-4 grid gap-3 border-t bg-card px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:px-0">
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
                <button className={primary} type="button" disabled={busy[selectedId] || !online}
                  onClick={() => void send(currentDraft, currentDraft.pending!)}>{busy[selectedId] ? "Sending…" : "Retry pending request"}</button>
              ) : (
                <div className="grid grid-cols-[auto_1fr] gap-2">
                  <button className={secondary} type="button" disabled={!online || !items.length || catalogueAmount === null} onClick={() => save(false)}>Save draft</button>
                  <button className={`${primary} min-h-12 gap-2`} type="button" disabled={!online || !items.length || catalogueAmount === null} onClick={() => save(true)}>
                    <Send size={17} aria-hidden="true" /> Send to billing counter
                  </button>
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
              <button className={secondary} type="submit" disabled={!online && !!currentDraft?.orderId}>Confirm cancellation</button>
            </form>
          ) : <button className={secondary} type="button" onClick={() => setShowCancel(true)}>Cancel draft</button>)}
        </Card>
      )}
      <Card id="submitted-orders" className="scroll-mt-24 space-y-2">
        <h2 className="font-semibold">Submitted orders</h2>
        {!history.length && !loading && <p className="text-sm">No submitted orders yet.</p>}
        <ul className="divide-y">
          {history.map((order) => (
            <li key={order.id}>
              <button type="button" onClick={() => select(order.id)} aria-pressed={selectedId === order.id}
                className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-md py-2 text-left text-sm hover:bg-muted aria-pressed:bg-muted">
                <span className="font-medium">{orderLabel(order.id)}</span>
                <span>{statusLabel[order.status]}</span>
                <time dateTime={order.submitted_at ?? order.created_at}>{new Date(order.submitted_at ?? order.created_at).toLocaleString("en-IN")}</time>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
