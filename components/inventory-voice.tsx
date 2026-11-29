"use client";

import { useEffect, useRef, useState } from "react";
import { actionLabels, buttonStyle, fieldStyle, InventoryActions, type InventoryOperation } from "@/components/inventory-actions";
import { audioExtension, productLabel, readVoiceResponse, submitOperation, type Candidate, type InventoryData, type Product, type VoicePreview } from "@/components/inventory-model";
import { ProductFields, readProduct } from "@/components/manual-product-entry";
import { Card } from "@/components/ui/card";
import { VoiceRecorder } from "@/components/voice-recorder";
import type { VoiceExtraction } from "@/lib/voice-contract";

type Mode = "REGISTER_PRODUCT" | "RESTOCK" | "RECONCILE_STOCK" | "UPDATE_PRICE";
const modes: Record<Mode, string> = { REGISTER_PRODUCT: "Register products", RESTOCK: "Add stock", RECONCILE_STOCK: "Reconcile stock", UPDATE_PRICE: "Update pricing" };
const duplicateActions = ["RESTOCK", "RECONCILE_STOCK", "UPDATE_PRICE", "PUT_PRODUCT_ALIAS"] as const;
type Item = VoiceExtraction["items"][number];
type Row = { item: Item; candidates: Candidate[]; choice: string; excluded: boolean; published?: boolean };

function suggestedFields(item: Item) {
  return {
    name: item.product_name ?? "", brand: item.brand ?? "", variant: item.variant ?? "",
    package_size: item.package_size ?? "", package_unit: item.package_unit ?? "",
    mrp: item.mrp ?? "", selling_price: item.selling_price ?? "", purchase_price: item.purchase_price ?? "",
    openingQuantity: item.quantity_unit === "pc" ? item.quantity ?? "" : "",
    selling_unit: item.quantity_unit === "pc" ? "pc" : "",
  };
}

function suggestedQuantity(item: Item, sellingUnit: string) {
  if (!item.quantity || item.quantity_unit === null) return undefined;
  if (item.quantity_unit === sellingUnit) return item.quantity;
  if ((item.quantity_unit === "g" && sellingUnit === "kg") || (item.quantity_unit === "ml" && sellingUnit === "l")) {
    return String(Number(item.quantity) / 1000);
  }
  return undefined;
}

function ExistingProduct({ candidate, onSaved }: { candidate: Candidate; onSaved: () => void }) {
  const [details, setDetails] = useState<Product>();
  const [error, setError] = useState("");
  const [action, setAction] = useState<InventoryOperation>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch(`/api/admin/inventory?${new URLSearchParams({ q: candidate.sku_code })}`, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const result = (await response.json()) as { data: InventoryData };
      const product = result.data.products.find(({ id }) => id === candidate.product_id);
      if (!product) throw new Error();
      if (!controller.signal.aborted) {
        setDetails(product);
        setError("");
      }
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setError("Could not load current stock and prices. Search the SKU in the catalogue.");
    });
    return () => controller.abort();
  }, [candidate.product_id, candidate.sku_code, revision]);

  return (
    <div className="space-y-3">
      <p>{productLabel(candidate)} · {candidate.sku_code}</p>
      {details && <p className="text-sm">Stock {details.quantity} {details.selling_unit} · MRP {details.mrp} · Selling {details.selling_price} · Purchase {details.purchase_price}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {duplicateActions.map((operation) => (
          <button type="button" key={operation} className={buttonStyle} disabled={!details} onClick={() => setAction(operation)}>
            {actionLabels[operation]}
          </button>
        ))}
      </div>
      {action && details && <InventoryActions key={action} product={details} operation={action} onSaved={() => {
        onSaved();
        setRevision((current) => current + 1);
      }} />}
    </div>
  );
}

export function InventoryVoice({ onSaved, onManual }: { onSaved: () => void; onManual?: (registerProduct: boolean) => void }) {
  const [mode, setMode] = useState<Mode>("REGISTER_PRODUCT");
  const [language, setLanguage] = useState("hinglish");
  const [transcript, setTranscript] = useState("");
  const [conflict, setConflict] = useState(false);
  const [emptyPreview, setEmptyPreview] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [pending, setPending] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [offline, setOffline] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; text: string }>();
  const forms = useRef(new Map<number, HTMLFormElement>());
  const retry = useRef<{ payload: string; key: string } | undefined>(undefined);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  function clear() {
    setTranscript("");
    setRows([]);
    setConflict(false);
    setEmptyPreview(false);
    setVoiceError("");
    setStatus(undefined);
    retry.current = undefined;
  }

  async function preview(audio: Blob, signal: AbortSignal) {
    clear();
    if (audio.size > 3.9 * 1024 * 1024) throw new Error("This recording is too large. Try a shorter recording.");
    const form = new FormData();
    form.set("audio", audio, `recording.${audioExtension(audio.type)}`);
    form.set("mode", mode);
    form.set("language", language);
    const timeout = AbortSignal.timeout(50_000);
    let response: Response;
    try {
      response = await fetch("/api/voice/preview", { body: form, method: "POST", signal: AbortSignal.any([signal, timeout]) });
    } catch {
      const msg = timeout.aborted
        ? "Voice processing timed out. Try a shorter recording or enter details manually."
        : "Could not reach voice processing. Check your connection and try again.";
      setVoiceError(msg);
      throw new Error(msg);
    }
    const parsed = await readVoiceResponse(response, "Could not process this recording. Try again or use manual entry.");
    if (signal.aborted) return;
    if (!parsed.ok) {
      if (parsed.transcript) setTranscript(parsed.transcript);
      setVoiceError(parsed.message);
      throw new Error(parsed.message);
    }
    const data = parsed.data.data as VoicePreview;
    const spokenMode = data.extraction.spoken_mode;
    setConflict(spokenMode !== null && spokenMode !== mode);
    setEmptyPreview(data.extraction.items.length === 0);
    setTranscript(data.transcript);
    setPreviewVersion((version) => version + 1);
    setRows(data.extraction.items.map((item, index) => ({
      item, candidates: data.matches[index]?.candidates ?? [], choice: data.matches[index]?.selectedProductId ?? "", excluded: false,
    })));
  }

  function patchRow(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, i) => i === index ? { ...row, ...patch } : row));
  }

  async function register(indices: number[]) {
    if (pending) return;
    const selectedForms = indices.map((index) => forms.current.get(index));
    if (selectedForms.some((form) => !form?.reportValidity())) return;
    const items = selectedForms.map((form) => readProduct(form!));
    setPending(true);
    setStatus(undefined);
    try {
      const multi = items.length > 1;
      const data = await submitOperation(multi
        ? { operation: "BULK_REGISTER_PRODUCTS", items }
        : { operation: "REGISTER_PRODUCT", ...items[0] }, retry);
      const results = multi ? data.items : [data];
      let duplicates = 0;
      indices.forEach((index, offset) => {
        const result = results[offset] as { created: boolean; product: Product };
        if (result.created) {
          patchRow(index, { published: true });
        } else {
          duplicates++;
          const candidate: Candidate = { ...result.product, product_id: result.product.id };
          patchRow(index, { choice: candidate.product_id, candidates: [candidate] });
        }
      });
      setStatus({ error: false, text: `${indices.length - duplicates} registered. ${duplicates} already existed. Duplicate stock was unchanged.` });
      onSaved();
    } catch (cause) {
      setStatus({ error: true, text: cause instanceof Error ? cause.message : "Could not confirm registration. Retry with the same details." });
    } finally {
      setPending(false);
    }
  }

  const registerable = rows.flatMap(({ choice, excluded, published }, index) => choice === "new" && !excluded && !published ? [index] : []);

  return (
    <Card id="voice-inventory" className="space-y-4">
      <h2 className="text-xl font-semibold">Voice inventory</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Operation
          <select className={fieldStyle} value={mode} disabled={pending} onChange={(event) => {
            clear();
            setMode(event.target.value as Mode);
          }}>
            {Object.entries(modes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Language
          <select className={fieldStyle} value={language} disabled={pending} onChange={(event) => {
            clear();
            setLanguage(event.target.value);
          }}>
            <option value="hinglish">Hinglish</option><option value="hi">Hindi</option><option value="en">English</option>
          </select>
        </label>
      </div>
      {offline && <p className="text-sm text-muted-foreground">Reconnect to send a recording, or enter details manually.</p>}
      <VoiceRecorder key={`${mode}:${language}`} onAudio={preview} onReset={clear} disabled={pending || offline} />
      {voiceError && onManual && (
        <button type="button" className={buttonStyle} onClick={() => onManual(mode === "REGISTER_PRODUCT")}>
          {mode === "REGISTER_PRODUCT" ? "Add product manually" : "Find product in catalogue"}
        </button>
      )}
      {transcript && <div>
        <h3 className="font-semibold">Transcript</h3>
        <p dir="auto" className="whitespace-pre-wrap break-words">{transcript}</p>
      </div>}
      {conflict && <p role="alert" className="text-destructive">The recording suggests a different operation. Change the mode and record again.</p>}
      {!conflict && emptyPreview && <p>No product details were recognized.</p>}
      {!conflict && rows.map((row, index) => {
        const product = row.candidates.find((candidate) => candidate.product_id === row.choice);
        const heading = row.item.product_name ?? `Product ${index + 1}`;
        return (
          <article key={`${previewVersion}:${index}`} className="space-y-3 rounded-lg border border-border p-4">
            <h3 className="font-semibold">{heading}</h3>
            {row.published ? <p>Registered.</p> : <>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={row.excluded} disabled={pending} onChange={(event) => patchRow(index, { excluded: event.target.checked })} />
                Ignore this item
              </label>
              {!row.excluded && <>
                {row.candidates.length > 1 && !row.choice && (
                  <p role="status" className="text-sm font-medium text-amber-900">Multiple matching products found — select the right SKU below.</p>
                )}
                <label className="grid gap-1 text-sm">Matching SKU
                  <select value={row.choice} disabled={pending} className={fieldStyle}
                    onChange={(event) => patchRow(index, { choice: event.target.value })}>
                    <option value="">Choose a product</option>
                    {row.candidates.map((candidate) => <option key={candidate.product_id} value={candidate.product_id}>
                      {productLabel(candidate)} · {candidate.sku_code}
                    </option>)}
                    {mode === "REGISTER_PRODUCT" && <option value="new">Register as a new product</option>}
                  </select>
                </label>
                {!row.candidates.length && mode !== "REGISTER_PRODUCT" && <p className="text-sm">No matching SKU. Use the catalogue to find the product and apply this action manually.</p>}
                {product && mode === "REGISTER_PRODUCT" && <ExistingProduct key={product.product_id} candidate={product} onSaved={onSaved} />}
                {product && mode !== "REGISTER_PRODUCT" && (
                  <InventoryActions key={product.product_id} product={{ ...product, id: product.product_id }}
                    operation={mode} initial={{
                      quantity: suggestedQuantity(row.item, product.selling_unit),
                      mrp: row.item.mrp ?? undefined, selling_price: row.item.selling_price ?? undefined,
                      purchase_price: row.item.purchase_price ?? undefined,
                    }} onSaved={onSaved} />
                )}
                {row.choice === "new" && mode === "REGISTER_PRODUCT" && (
                  <form ref={(node) => { if (node) forms.current.set(index, node); else forms.current.delete(index); }}
                    className="space-y-3" onSubmit={(event) => {
                      event.preventDefault();
                      void register([index]);
                    }}>
                    {row.item.quantity && <p className="text-sm text-muted-foreground">Spoken stock: {row.item.quantity} {row.item.quantity_unit ?? "(unit unclear)"}. Confirm opening stock in the selling unit.</p>}
                    <fieldset disabled={pending}>
                      <ProductFields initial={suggestedFields(row.item)} />
                    </fieldset>
                    <button type="submit" className={buttonStyle} disabled={pending}>Confirm this product</button>
                  </form>
                )}
              </>}
            </>}
          </article>
        );
      })}
      {!conflict && registerable.length > 1 && (
        <button type="button" className={`${buttonStyle} bg-primary text-primary-foreground`} disabled={pending}
          onClick={() => void register(registerable)}>Confirm {registerable.length} products</button>
      )}
      {pending && <p role="status">Saving products…</p>}
      {status && <p role={status.error ? "alert" : "status"} className={status.error ? "text-destructive" : undefined}>{status.text}</p>}
    </Card>
  );
}
