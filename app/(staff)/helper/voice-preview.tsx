import { useMemo, useState } from "react";
import { VoiceRecorder } from "@/components/voice-recorder";
import { audioExtension, productLabel, readVoiceResponse, type Candidate, type VoicePreview } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
import { formatInr } from "@/lib/billing-money";
import { assessStock, liveInventorySuggestions, type CatalogueEntry } from "@/lib/helper-search";
import { normalizeVoiceOrderQuantity } from "@/lib/voice-order-quantity";
import type { voiceOrderAction } from "@/lib/voice-contract";

type OrderAction = (typeof voiceOrderAction)["options"][number];
type Numeric = string | number;

export type VoiceOrderProduct = Candidate & {
  selling_unit: "pc" | "kg" | "l";
  selling_price: Numeric;
  gst_rate?: Numeric;
  quantity_on_hand: Numeric | null;
};

export type VoiceOrderChange = {
  action: OrderAction;
  product: VoiceOrderProduct;
  quantity: string | null;
};

type OrderPreview = Omit<VoicePreview, "matches"> & {
  matches: { candidates: VoiceOrderProduct[]; selectedProductId: string | null }[];
};

type Correction = {
  productId: string;
  action: OrderAction | "";
  quantity: string;
  skipped: boolean;
};

const inputClass = "min-h-11 rounded-md border bg-background px-2 py-1";

function stockLabel(product: VoiceOrderProduct) {
  if (product.quantity_on_hand === null) return "Stock unavailable";
  if (Number(product.quantity_on_hand) <= 0) return "Out of stock";
  return `${product.quantity_on_hand} ${product.selling_unit} available`;
}

export function HelperVoicePreview({ onApply, offline = false, onManual, catalogue = null, catalogueStale = false, basket = [] }: {
  onApply: (changes: VoiceOrderChange[]) => string | undefined | void;
  offline?: boolean;
  onManual: () => void;
  catalogue?: CatalogueEntry[] | null;
  catalogueStale?: boolean;
  basket?: { product: VoiceOrderProduct; quantity: string }[];
}) {
  const [liveTranscript, setLiveTranscript] = useState("");
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [recognizing, setRecognizing] = useState(false);
  const [recordingId, setRecordingId] = useState(0);

  const basketQuantities = useMemo(
    () => new Map(basket.map((item) => [item.product.product_id, item.quantity])),
    [basket],
  );
  const catalogueById = useMemo(
    () => new Map((catalogue ?? []).map((entry) => [entry.product.product_id, entry.product])),
    [catalogue],
  );
  const liveSuggestions = useMemo(
    () => (!preview && catalogue && liveTranscript.trim() ? liveInventorySuggestions(catalogue, liveTranscript) : null),
    [preview, catalogue, liveTranscript],
  );

  const liveProduct = (candidate: VoiceOrderProduct) => catalogueById.get(candidate.product_id) ?? candidate;
  const wrongMode = !!preview?.extraction.spoken_mode && preview.extraction.spoken_mode !== "CREATE_ORDER";
  const chosen = corrections.filter((item) => !item.skipped);
  const clarificationNeeded = corrections.some((item, index) => {
    if (item.skipped) return false;
    const rawCandidate = preview?.matches[index]?.candidates.find((candidate) => candidate.product_id === item.productId);
    const product = rawCandidate ? liveProduct(rawCandidate) : undefined;
    if (!product || !item.action) return true;
    if (item.action === "REMOVE") return false;
    const validQty = normalizeVoiceOrderQuantity(item.quantity.trim(), product.selling_unit, product.selling_unit);
    if (!validQty) return true;
    const inBasket = item.action === "ADD" ? (basketQuantities.get(product.product_id) ?? 0) : 0;
    const check = assessStock(product, validQty, inBasket);
    return check.outOfStock || check.insufficient;
  });

  function clearPreview() {
    setLiveTranscript("");
    setPreview(null);
    setCorrections([]);
    setTranscript("");
    setError("");
    setNotice("");
    setRecognizing(false);
  }

  function applyServerPreview(data: OrderPreview) {
    setLiveTranscript("");
    setPreview(data);
    setTranscript(data.transcript);
    setCorrections(data.extraction.items.map((item, index) => {
      const match = data.matches[index];
      const product = match?.candidates.find((candidate) => candidate.product_id === match.selectedProductId);
      return {
        productId: product?.product_id ?? "",
        action: item.order_action ?? "",
        quantity: product ? normalizeVoiceOrderQuantity(item.quantity, item.quantity_unit, product.selling_unit) : "",
        skipped: false,
      };
    }));
  }

  async function requestPreview(form: FormData, signal: AbortSignal) {
    const timeout = AbortSignal.timeout(50_000);
    const response = await fetch("/api/voice/preview", {
      method: "POST",
      body: form,
      signal: AbortSignal.any([signal, timeout]),
    });
    return { response, timeout };
  }

  async function previewAudio(audio: Blob, signal: AbortSignal) {
    clearPreview();
    if (audio.size > 3.9 * 1024 * 1024) {
      setError("This recording is too large. Record a shorter clip or search manually.");
      return;
    }
    setRecognizing(true);
    const form = new FormData();
    form.set("audio", audio, `order.${audioExtension(audio.type)}`);
    form.set("language", "auto");
    form.set("mode", "CREATE_ORDER");

    let timeoutAborted = false;
    try {
      const { response, timeout } = await requestPreview(form, signal);
      timeoutAborted = timeout.aborted;
      const parsed = await readVoiceResponse(response, "Voice preview is unavailable. You can still add products manually.");
      if (signal.aborted) return;
      if (!parsed.ok) {
        if (parsed.transcript) setTranscript(parsed.transcript);
        setError(parsed.message);
        return;
      }
      applyServerPreview(parsed.data.data as OrderPreview);
    } catch {
      if (signal.aborted) return;
      setError(timeoutAborted ? "Voice processing timed out. Try again or add products manually."
        : "Could not load the voice preview. Try again or add products manually.");
    } finally {
      if (!signal.aborted) setRecognizing(false);
    }
  }

  async function previewTranscript(finalTranscript: string, fallbackAudio: Blob, signal: AbortSignal) {
    clearPreview();
    setRecognizing(true);
    const form = new FormData();
    form.set("transcript", finalTranscript);
    form.set("language", "auto");
    form.set("mode", "CREATE_ORDER");

    try {
      const { response } = await requestPreview(form, signal);
      const parsed = await readVoiceResponse(response, "");
      if (signal.aborted) return;
      if (parsed.ok) {
        const data = parsed.data.data as OrderPreview;
        if (data.extraction.items.length > 0) {
          applyServerPreview(data);
          return;
        }
      }
      // Fallback to existing Groq audio transcription if browser transcript had no extractable items
      await previewAudio(fallbackAudio, signal);
    } catch {
      if (!signal.aborted) await previewAudio(fallbackAudio, signal);
    } finally {
      if (!signal.aborted) setRecognizing(false);
    }
  }

  function updateCorrection(index: number, correction: Partial<Correction>) {
    setError("");
    setCorrections((current) => current.map((item, position) => position === index ? { ...item, ...correction } : item));
  }

  function applyChanges() {
    if (!preview || wrongMode) return;
    const changes: VoiceOrderChange[] = [];
    for (const [index, correction] of corrections.entries()) {
      if (correction.skipped) continue;
      const rawCandidate = preview.matches[index]?.candidates.find((candidate) => candidate.product_id === correction.productId);
      const product = rawCandidate ? liveProduct(rawCandidate) : undefined;
      const action = correction.action;
      if (!product || !action) {
        setError(`Choose the SKU and action for ${preview.extraction.items[index].product_name ?? "the unresolved product"}, or skip this line.`);
        return;
      }

      const quantity = action === "REMOVE" ? null :
        normalizeVoiceOrderQuantity(correction.quantity.trim(), product.selling_unit, product.selling_unit);
      if (quantity === "") {
        setError(`Enter a valid quantity in ${product.selling_unit} for ${product.name}.`);
        return;
      }
      if (action !== "REMOVE") {
        const inBasket = action === "ADD" ? (basketQuantities.get(product.product_id) ?? 0) : 0;
        const stock = assessStock(product, quantity, inBasket);
        if (stock.outOfStock || stock.insufficient) {
          setError(`Requested: ${quantity} ${product.selling_unit}. Available: ${stock.available ?? 0} ${product.selling_unit}. Insufficient stock.`);
          return;
        }
      }
      changes.push({ action, product, quantity });
    }

    if (!changes.length) return;
    const problem = onApply(changes);
    if (problem) {
      setError(problem);
      return;
    }
    clearPreview();
    setRecordingId((id) => id + 1);
    setNotice("Voice changes applied to this draft.");
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Add products by voice</h2>
        <p className="text-sm text-muted-foreground">Speak in Indian English, Hindi or Hinglish (e.g. “2 packets Amul milk”, “5 kg rice”). Fills automatically in Indian English.</p>
      </div>
      {offline && <p className="text-sm text-muted-foreground">Reconnect to send a recording.</p>}
      <VoiceRecorder
        key={recordingId}
        onAudio={previewAudio}
        onLiveTranscript={setLiveTranscript}
        onTranscriptReady={previewTranscript}
        onReset={clearPreview}
        disabled={offline}
        quick
      />
      {liveSuggestions && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Listening: “{liveSuggestions.cleanedTranscript}”</span>
            {catalogueStale && <span className="font-semibold text-amber-900">Stock may be stale</span>}
          </div>
          {liveSuggestions.requestedQuantity && (
            <p className="text-xs font-medium">
              Heard quantity: {liveSuggestions.requestedQuantity} {liveSuggestions.requestedUnit ?? ""} (stop recording to confirm)
            </p>
          )}
          {liveSuggestions.matches.length > 0 ? (
            <ul className="divide-y divide-border">
              {liveSuggestions.matches.map((product) => {
                const inBasket = basketQuantities.get(product.product_id) ?? 0;
                const check = assessStock(
                  product,
                  liveSuggestions.requestedUnit && liveSuggestions.requestedUnit === product.selling_unit
                    ? liveSuggestions.requestedQuantity
                    : null,
                  inBasket,
                );
                return (
                  <li key={product.product_id} className="py-2 text-sm">
                    <p className="font-medium">{productLabel(product)}</p>
                    <p className="text-xs text-muted-foreground">
                      {product.sku_code} · {formatInr(product.selling_price)} per {product.selling_unit} ·{" "}
                      <span className={check.outOfStock ? "font-semibold text-destructive" : undefined}>{stockLabel(product)}</span>
                      {check.insufficient && (
                        <span className="ml-2 font-semibold text-destructive">
                          Requested: {liveSuggestions.requestedQuantity} · Available: {check.available} · Insufficient stock
                        </span>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : liveSuggestions.query ? (
            <p className="text-xs text-muted-foreground">No matching in-store SKU yet for “{liveSuggestions.query}”.</p>
          ) : null}
        </div>
      )}
      {recognizing && <p className="text-sm text-muted-foreground">Identifying products from your recording.</p>}
      {error && <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <button className="min-h-11 rounded-md border px-3 text-sm font-semibold" type="button" onClick={onManual}>Find products manually</button>
      </div>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-950">{notice}</p>}
      {transcript && <div className="rounded-lg bg-muted p-3">
        <h3 className="text-sm font-semibold">What we heard</h3>
        <p className="mt-1 whitespace-pre-wrap text-sm">{transcript}</p>
      </div>}
      {wrongMode && <p role="alert" className="text-sm">This sounds like a different task. Record changes for this customer order.</p>}
      {preview?.extraction.items.length === 0 && <p role="status" className="text-sm">No products were recognized. Try another recording or find products manually.</p>}
      {!wrongMode && chosen.length > 0 && (
        <p role="status" className={`rounded-lg p-3 text-sm font-semibold ${clarificationNeeded ? "bg-amber-50 text-amber-950" : "bg-blue-50 text-blue-950"}`}>
          {clarificationNeeded ? "Check the product choices, stock warnings, actions and quantities below." : "Ready to add to this draft."}
        </p>
      )}
      {!wrongMode && preview?.extraction.items.map((item, index) => {
        const match = preview.matches[index];
        const correction = corrections[index];
        if (!correction) return null;
        const rawCandidate = match?.candidates.find((candidate) => candidate.product_id === correction.productId);
        const product = rawCandidate ? liveProduct(rawCandidate) : undefined;
        const inBasket = correction.action === "ADD" && product ? (basketQuantities.get(product.product_id) ?? 0) : 0;
        const normalizedQty = product && correction.action !== "REMOVE"
          ? normalizeVoiceOrderQuantity(correction.quantity.trim(), product.selling_unit, product.selling_unit)
          : "";
        const stockCheck = product && correction.action !== "REMOVE"
          ? assessStock(product, normalizedQty || correction.quantity.trim(), inBasket)
          : null;
        return (
          <div key={index} className="space-y-2 rounded-md border p-3">
            <p className="font-medium">{item.product_name ?? "Unresolved product"}</p>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={correction.skipped} onChange={(event) => updateCorrection(index, { skipped: event.target.checked })} />
              Skip this line
            </label>
            {!correction.skipped && (
              <>
                {match?.candidates.length ? (
                  <fieldset className="space-y-1">
                    <legend className="mb-1 text-sm font-medium">
                      {match.candidates.length > 1 && !correction.productId ? "Multiple matching products found — select the right SKU" : "Product variant"}
                    </legend>
                    {match.candidates.map((raw) => {
                      const candidate = liveProduct(raw);
                      return (
                        <label key={candidate.product_id} className="flex min-h-11 items-center gap-3 rounded-md border p-2 text-sm has-checked:border-primary has-checked:bg-accent">
                          <input type="radio" name={`variant-${index}`} checked={candidate.product_id === correction.productId}
                            onChange={() => updateCorrection(index, {
                              productId: candidate.product_id,
                              quantity: normalizeVoiceOrderQuantity(item.quantity, item.quantity_unit, candidate.selling_unit),
                            })} />
                          <span className="min-w-0">
                            <span className="block font-medium">{productLabel(candidate)}</span>
                            <span className="block break-words text-muted-foreground">{candidate.sku_code} · {formatInr(candidate.selling_price)} per {candidate.selling_unit} · {stockLabel(candidate)}</span>
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : <p className="text-sm">No matching product. Skip this line and search the catalogue manually.</p>}
                <label className="grid gap-1 text-sm">Action
                  <select className={inputClass} value={correction.action} onChange={(event) => updateCorrection(index, { action: event.target.value as Correction["action"] })}>
                    <option value="">Choose an action</option>
                    <option value="ADD">Add quantity</option>
                    <option value="REMOVE">Remove whole line</option>
                    <option value="SET_QUANTITY">Replace quantity</option>
                  </select>
                </label>
                {correction.action !== "REMOVE" && <label className="grid gap-1 text-sm">
                  Quantity {product ? `(${product.selling_unit})` : ""}
                  {product && !correction.quantity && item.quantity !== null && (
                    <span className="text-xs text-amber-900">Heard: {item.quantity} {item.quantity_unit ?? ""}. Enter quantity in {product.selling_unit}.</span>
                  )}
                  <input className={inputClass} value={correction.quantity} onChange={(event) => updateCorrection(index, { quantity: event.target.value })} inputMode={product?.selling_unit === "pc" ? "numeric" : "decimal"} />
                </label>}
                {product && stockCheck?.outOfStock && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    Out of stock (0 {product.selling_unit} available). Choose another product or skip this line.
                  </p>
                )}
                {product && !stockCheck?.outOfStock && stockCheck?.insufficient && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    Requested: {correction.quantity} {product.selling_unit}
                    {stockCheck.inBasket > 0 ? ` (+ ${stockCheck.inBasket} in basket)` : ""} · Available: {stockCheck.available} {product.selling_unit} · Insufficient stock.
                  </p>
                )}
              </>
            )}
          </div>
        );
      })}
      {!wrongMode && chosen.length > 0 &&
        <button className="min-h-12 w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:w-auto"
          type="button" disabled={clarificationNeeded} onClick={applyChanges}>
          Apply changes to draft
        </button>}
    </Card>
  );
}
