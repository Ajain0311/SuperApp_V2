"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Minus, Plus, Search, Mic, Receipt } from "lucide-react";
import { productLabel } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
import { FieldMic } from "@/components/field-mic";
import { isCountableUnit } from "@/components/catalogue/units";
import { BillingError, formatInr, orderRequest, useOrderUpdates, type UpdateScope } from "@/lib/billing-client";
import { applyBasketChanges, estimatedLineAmount, estimatedTotal, stepQuantity, validQuantity, type BasketItem } from "./basket";
import { findProducts, readStoreTaxSetting } from "./helper-order-data";
import { localMatches, syncHelperCatalogue, type CatalogueEntry } from "@/lib/helper-search";
import { HelperVoicePreview, type VoiceOrderChange, type VoiceOrderProduct } from "./voice-preview";

type BillResult = {
  invoice_id: string;
  order_id: string;
  subtotal: string;
  tax_total: string;
  total: string;
};

type Bill = {
  localId: string;
  items: BasketItem[];
  billKey?: string;
  pending?: boolean;
};

type Success = {
  invoiceId: string;
  total: string;
  subtotal: string;
  taxTotal: string;
};

const primary = "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const input = "min-h-11 min-w-0 rounded-lg border bg-background px-3 py-2";
const billButton = "inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-lg font-bold text-primary-foreground shadow-sm disabled:opacity-50 sm:min-h-16 sm:text-xl";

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

function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function emptyBill(): Bill {
  return { localId: crypto.randomUUID(), items: [] };
}

function ManualSearch({ storeId, onApply, offline, catalogue }: {
  storeId: string;
  onApply: (changes: VoiceOrderChange[]) => string | undefined;
  offline: boolean;
  catalogue: CatalogueEntry[] | null;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<VoiceOrderProduct[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const searchSeq = useRef(0);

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
      if (seq === searchSeq.current) setResults(found as VoiceOrderProduct[]);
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
      {offline && <p className="text-sm text-muted-foreground">Reconnect to search the catalogue.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {results?.length === 0 && <p className="text-sm">No catalogue matches.</p>}
      {results?.length ? (
        <ul className="divide-y">
          {results.map((product) => (
            <li key={product.product_id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">{productLabel(product)}</p>
                <p className="break-words text-sm text-muted-foreground">
                  {product.sku_code} · {product.selling_price == null ? "—" : formatInr(product.selling_price)} per {product.selling_unit}
                </p>
              </div>
              <button type="button" className={`${secondary} min-h-12 min-w-16`} onClick={() => add(product)} aria-label={`Add ${productLabel(product)}`}>
                Add
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

export function HelperOrders({ storeId, userId }: { storeId: string; userId: string }) {
  const online = useSyncExternalStore(subscribeConnection, isOnline, initiallyOnline);
  const storageKey = `superapp:helper-bill:${storeId}:${userId}`;
  const billRef = useRef<Bill>(emptyBill());
  const signingOut = useRef(false);
  const billingLock = useRef(false);
  const [bill, setBill] = useState<Bill>(() => emptyBill());
  const [pricesIncludeTax, setPricesIncludeTax] = useState<boolean | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [entryMode, setEntryMode] = useState<"voice" | "search">("voice");
  const [catalogue, setCatalogue] = useState<CatalogueEntry[] | null>(null);
  const [catalogueStale, setCatalogueStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error: boolean }>({ text: "", error: false });
  const [success, setSuccess] = useState<Success | null>(null);
  const catalogueSequence = useRef(0);

  const persist = useCallback((next: Bill) => {
    if (signingOut.current) return;
    billRef.current = next;
    setBill(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify({ localId: next.localId, items: next.items, billKey: next.billKey }));
    } catch {
      setStorageError("This device could not keep a copy of the bill. Keep this page open until billing is confirmed.");
    }
  }, [storageKey]);

  const syncBillProducts = useCallback((entries: CatalogueEntry[]) => {
    const byId = new Map(entries.map((entry) => [entry.product.product_id, entry.product]));
    const current = billRef.current;
    if (current.pending || !current.items.length) return;
    let changed = false;
    const nextItems = current.items.map((line) => {
      const fresh = byId.get(line.product.product_id) as VoiceOrderProduct | undefined;
      if (!fresh) return line;
      if (fresh.selling_price !== line.product.selling_price || fresh.name !== line.product.name) {
        changed = true;
        return { ...line, product: fresh };
      }
      return line;
    });
    if (changed) persist({ ...current, items: nextItems });
  }, [persist]);

  const refreshCatalogue = useCallback(async () => {
    const seq = ++catalogueSequence.current;
    try {
      const synced = await syncHelperCatalogue(storeId);
      if (seq !== catalogueSequence.current) return;
      if (synced.status === "ok") {
        setCatalogue(synced.entries);
        setCatalogueStale(false);
        syncBillProducts(synced.entries);
      } else if (synced.status === "too_large") {
        setCatalogue(null);
        setCatalogueStale(false);
      } else {
        setCatalogueStale(true);
      }
    } catch {
      if (seq === catalogueSequence.current) setCatalogueStale(true);
    }
  }, [storeId, syncBillProducts]);

  const refresh = useCallback(async (scope: UpdateScope = "all") => {
    if (scope === "orders" || scope === "all") {
      try {
        setPricesIncludeTax(await readStoreTaxSetting(storeId));
      } catch {
        // Tax label falls back to catalogue amount.
      }
    }
    if (scope === "catalogue" || scope === "all") {
      await refreshCatalogue();
    }
  }, [storeId, refreshCatalogue]);

  useOrderUpdates(storeId, refresh);

  useEffect(() => {
    function stopPersisting() {
      signingOut.current = true;
    }
    window.addEventListener("superapp:sign-out", stopPersisting);
    const timer = window.setTimeout(() => {
      if (signingOut.current) return;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Bill | null;
          if (parsed && Array.isArray(parsed.items)) {
            const recovered: Bill = {
              localId: parsed.localId || crypto.randomUUID(),
              items: parsed.items,
              billKey: parsed.billKey,
            };
            billRef.current = recovered;
            setBill(recovered);
          }
        }
      } catch {
        setStorageError("A local bill could not be read.");
      }
      setStorageReady(true);
      void refresh();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("superapp:sign-out", stopPersisting);
    };
  }, [storageKey, refresh]);

  function newBill() {
    const next = emptyBill();
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    billRef.current = next;
    setBill(next);
    setSuccess(null);
    setStatus({ text: "", error: false });
    setEntryMode("voice");
  }

  function apply(changes: VoiceOrderChange[]) {
    if (bill.pending || success) return "Finish or clear the current bill first.";
    const result = applyBasketChanges(billRef.current.items, changes);
    if (!result.items) return result.error;
    persist({ ...billRef.current, items: result.items, billKey: undefined });
    return undefined;
  }

  function editQuantity(productId: string, quantity: string) {
    if (bill.pending || success) return;
    persist({
      ...billRef.current,
      billKey: undefined,
      items: billRef.current.items.map((line) => line.product.product_id === productId ? { ...line, quantity } : line),
    });
  }

  async function createBill() {
    const current = billRef.current;
    if (!current.items.length || billingLock.current || success) return;
    if (current.items.some(({ product, quantity }) => !validQuantity(quantity, product.selling_unit))) {
      setStatus({ text: "Check quantities. Use whole pieces/pouches/packets or up to three decimal places for loose goods.", error: true });
      return;
    }
    const key = current.billKey ?? crypto.randomUUID();
    billingLock.current = true;
    setBusy(true);
    setStatus({ text: "", error: false });
    persist({ ...current, billKey: key, pending: true });
    try {
      const result = await orderRequest<BillResult>({
        operation: "CREATE_DIRECT_BILL",
        key,
        items: current.items.map(({ product, quantity }) => ({
          product_id: product.product_id,
          quantity,
        })),
      });
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      billRef.current = { ...current, billKey: key, pending: false, items: [] };
      setBill(billRef.current);
      setSuccess({
        invoiceId: result.invoice_id,
        total: result.total,
        subtotal: result.subtotal,
        taxTotal: result.tax_total,
      });
      setStatus({ text: "Bill created.", error: false });
    } catch (error) {
      const uncertain = error instanceof BillingError ? error.uncertain : true;
      persist({ ...billRef.current, billKey: key, pending: uncertain });
      const billingNotReady = error instanceof BillingError && error.code === "BILLING_NOT_READY";
      setStatus({
        text: billingNotReady
          ? error.message
          : uncertain
            ? "Bill result is unknown. Tap Bill again to retry with the same request."
            : message(error, "Could not create the bill."),
        error: true,
      });
    } finally {
      billingLock.current = false;
      setBusy(false);
    }
  }

  const items = bill.items;
  const catalogueAmount = items.length ? estimatedTotal(items) : null;
  const estimate = pricesIncludeTax === false && items.length ? estimatedTotal(items, false) : catalogueAmount;
  const estimateIncludesTax = pricesIncludeTax === true || (pricesIncludeTax === false && estimate !== null);
  const displayedEstimate = estimate ?? catalogueAmount;
  const canEdit = storageReady && !bill.pending && !success && !busy;

  if (success) {
    return (
      <div className="space-y-5">
        <Card className="space-y-4 p-5">
          <h1 className="text-2xl font-semibold text-emerald-950">Bill complete</h1>
          <p className="text-sm text-muted-foreground">Invoice {success.invoiceId.slice(0, 8).toUpperCase()}</p>
          <dl className="grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-muted-foreground">Subtotal</dt><dd className="text-lg font-semibold">{formatInr(success.subtotal)}</dd></div>
            <div><dt className="text-muted-foreground">Tax</dt><dd className="text-lg font-semibold">{formatInr(success.taxTotal)}</dd></div>
            <div><dt className="text-muted-foreground">Total</dt><dd className="text-2xl font-bold">{formatInr(success.total)}</dd></div>
          </dl>
          <button type="button" className={billButton} onClick={newBill}>
            <Plus size={22} aria-hidden="true" /> New Bill
          </button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header id="new-order" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Billing</h1>
        <button className={`${primary} min-h-12 gap-2`} type="button" disabled={!storageReady || busy} onClick={() => {
          if (items.length && !window.confirm("Clear the current bill and start a new one?")) return;
          newBill();
        }}>
          <Plus size={18} aria-hidden="true" /> New Bill
        </button>
      </header>
      {!online && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        You’re offline. Reconnect to search, use voice, or create a bill.
      </p>}
      {storageError && <p role="alert" className="text-sm text-destructive">{storageError}</p>}
      {catalogueStale && online && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <p role="status">Catalogue sync failed — prices may be out of date.</p>
          <button className={secondary} type="button" onClick={() => void refresh("catalogue")}>Refresh catalogue</button>
        </div>
      )}

      {canEdit && (
        <div className="space-y-3">
          <div role="group" aria-label="Add products" className="grid grid-cols-2 gap-2">
            <button type="button" className={`${entryMode === "voice" ? primary : secondary} min-h-12 gap-2`} aria-pressed={entryMode === "voice"}
              onClick={() => setEntryMode("voice")}><Mic size={18} aria-hidden="true" /> Voice</button>
            <button type="button" className={`${entryMode === "search" ? primary : secondary} min-h-12 gap-2`} aria-pressed={entryMode === "search"}
              onClick={() => setEntryMode("search")}><Search size={18} aria-hidden="true" /> Search</button>
          </div>
          <div hidden={entryMode !== "voice"}>
            <HelperVoicePreview onApply={apply} offline={!online} onManual={() => setEntryMode("search")}
              catalogue={catalogue} catalogueStale={catalogueStale} basket={items} />
          </div>
          <div hidden={entryMode !== "search"}>
            <ManualSearch storeId={storeId} onApply={apply} offline={!online} catalogue={catalogue} />
          </div>
        </div>
      )}

      <Card className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Current bill</h2>
          <p className="rounded-lg bg-muted px-2 py-1 text-sm">{items.length} line{items.length === 1 ? "" : "s"}</p>
        </header>
        {status.text && (
          <p role={status.error ? "alert" : "status"} className={status.error ? "text-sm text-destructive" : "rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-950"}>
            {status.text}
          </p>
        )}
        {canEdit && !items.length && <p className="text-sm text-muted-foreground">Speak or search to add products.</p>}
        {!!items.length && (
          <ul className="divide-y">
            {items.map(({ product, quantity }) => {
              const quantityValid = validQuantity(quantity, product.selling_unit);
              const lower = stepQuantity(quantity, product.selling_unit, -1);
              const higher = stepQuantity(quantity, product.selling_unit, 1);
              return (
                <li className="grid gap-2 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center" key={product.product_id}>
                  <div className="min-w-0">
                    <p className="font-medium">{productLabel(product)}</p>
                    <p className="break-words text-sm text-muted-foreground">
                      {quantity} {product.selling_unit} · {product.selling_price == null ? "—" : formatInr(product.selling_price)}/{product.selling_unit}
                      {(() => {
                        const line = estimatedLineAmount(product, quantity);
                        return line ? ` — ${formatInr(line)}` : "";
                      })()}
                    </p>
                  </div>
                  {canEdit ? (
                    <>
                      <div className="flex flex-wrap items-end gap-1">
                        <button type="button" className={`${secondary} min-w-12 px-2 text-lg`} aria-label={`Decrease quantity for ${productLabel(product)}`}
                          disabled={lower === null} onClick={() => lower && editQuantity(product.product_id, lower)}><Minus size={18} aria-hidden="true" /></button>
                        <label className="grid gap-1 text-xs">
                          Qty ({product.selling_unit})
                          <input className={`${input} w-20 px-2 text-center text-base tabular-nums`} aria-label={`Quantity for ${productLabel(product)}`}
                            value={quantity} inputMode={isCountableUnit(product.selling_unit) ? "numeric" : "decimal"}
                            aria-invalid={!quantityValid} maxLength={16} onChange={(event) => editQuantity(product.product_id, event.target.value)} />
                        </label>
                        <FieldMic label={`Quantity for ${productLabel(product)}`} kind="number" unit={product.selling_unit} disabled={!online}
                          onFill={(value) => editQuantity(product.product_id, value)} />
                        <button type="button" className={`${secondary} min-w-12 px-2 text-lg`} aria-label={`Increase quantity for ${productLabel(product)}`}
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

        <div className="sticky bottom-0 z-10 -mx-4 grid gap-3 border-t bg-card px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:px-0">
          <div>
            <p className="text-xl font-bold tabular-nums sm:text-2xl">
              {estimateIncludesTax ? "Total" : "Catalogue amount"}{" "}
              {displayedEstimate === null ? "—" : formatInr(displayedEstimate)}
            </p>
            <p className="text-sm text-muted-foreground">
              {pricesIncludeTax === true
                ? "Catalogue prices include configured tax."
                : pricesIncludeTax === false
                  ? "Catalogue prices exclude tax. Tax is confirmed on the invoice."
                  : "Final tax is confirmed on the invoice."}
            </p>
          </div>
          <button
            type="button"
            className={billButton}
            disabled={!online || busy || !items.length || catalogueAmount === null}
            onClick={() => void createBill()}
          >
            <Receipt size={22} aria-hidden="true" />
            {busy ? "Billing…" : bill.pending ? "Retry Bill" : "Bill"}
          </button>
        </div>
      </Card>
    </div>
  );
}
