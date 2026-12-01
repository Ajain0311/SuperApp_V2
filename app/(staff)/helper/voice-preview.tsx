"use client";

import { useMemo, useRef, useState } from "react";
import { VoiceRecorder, type FinalSegmentResult } from "@/components/voice-recorder";
import { audioExtension, productLabel, readVoiceResponse, type Candidate, type VoicePreview } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
import { formatInr } from "@/lib/billing-money";
import { liveCatalogueSuggestions, liveInventorySuggestions, localBestMatches, type CatalogueEntry } from "@/lib/helper-search";
import { normalizeVoiceOrderQuantity } from "@/lib/voice-order-quantity";
import { isCountableUnit } from "@/components/catalogue/units";
import type { voiceOrderAction } from "@/lib/voice-contract";

type OrderAction = (typeof voiceOrderAction)["options"][number];
type Numeric = string | number;

export type VoiceOrderProduct = Candidate & {
  selling_unit: "pc" | "kg" | "l" | "pouch" | "packet";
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
const primary = "min-h-12 w-full rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:w-auto";

function quantityForUnit(raw: string, spokenUnit: string | null, sellingUnit: VoiceOrderProduct["selling_unit"]) {
  const normalized = normalizeVoiceOrderQuantity(raw, spokenUnit, sellingUnit === "pouch" || sellingUnit === "packet" ? "pc" : sellingUnit);
  if (normalized) return normalized;
  if (isCountableUnit(sellingUnit) && /^\d{1,12}$/.test(raw) && /[1-9]/.test(raw)) return raw;
  if (!isCountableUnit(sellingUnit) && /^\d{1,12}(?:\.\d{1,3})?$/.test(raw) && /[1-9]/.test(raw) && (!spokenUnit || spokenUnit === sellingUnit)) {
    return raw;
  }
  return "";
}

export function HelperVoicePreview({ onApply, offline = false, onManual, catalogue = null, catalogueStale = false }: {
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
  const lastAutoCommitRef = useRef<{ key: string; at: number } | null>(null);

  const catalogueById = useMemo(
    () => new Map((catalogue ?? []).map((entry) => [entry.product.product_id, entry.product])),
    [catalogue],
  );
  const liveSuggestions = useMemo(
    () => (!preview && catalogue && liveTranscript.trim() ? liveInventorySuggestions(catalogue, liveTranscript) : null),
    [preview, catalogue, liveTranscript],
  );

  const liveProduct = (candidate: VoiceOrderProduct) => {
    const fresh = catalogueById.get(candidate.product_id);
    return (fresh ?? candidate) as VoiceOrderProduct;
  };

  /** Browser finals are noisy-store hints only — never commit until Whisper cleans the clip. */
  function handleFinalSegment(raw: string): FinalSegmentResult {
    if (raw.trim()) setLiveTranscript(raw);
    return "stop";
  }

  /**
   * Top-tier noisy-store add: Whisper transcript → local catalogue match.
   * Returns true when a line was added.
   */
  function tryAutoAddFromSpeech(raw: string): boolean {
    if (offline || !catalogue || preview) return false;
    const key = raw.trim().toLowerCase();
    if (!key) return false;
    const now = Date.now();
    const previous = lastAutoCommitRef.current;
    if (previous && previous.key === key && now - previous.at < 1200) return false;

    const suggestion = liveCatalogueSuggestions(catalogue, raw);
    if (!suggestion.query && !suggestion.priceIdentity) return false;

    const best = localBestMatches(catalogue, suggestion.query, suggestion.priceIdentity);
    if (!best.length) return false;
    const sameName = best.every(
      (row) => String(row.name ?? "").trim().toLowerCase() === String(best[0].name ?? "").trim().toLowerCase(),
    );
    const canAuto = best.length === 1 || !!suggestion.priceIdentity || sameName;
    if (!canAuto || !best[0]) return false;

    const product = liveProduct(best[0]);
    const heardQty = suggestion.requestedQuantity
      ? quantityForUnit(String(suggestion.requestedQuantity), suggestion.requestedUnit, product.selling_unit)
      : "";
    const addQty = heardQty || "1";
    if (!addQty) return false;

    lastAutoCommitRef.current = { key, at: now };
    const result = onApply([{ action: "ADD", product, quantity: addQty }]);
    if (result) {
      setError(result);
      return false;
    }
    setError("");
    setNotice(`Added ${productLabel(product)} (${addQty} ${product.selling_unit}). Tap mic for next item.`);
    setLiveTranscript("");
    setPreview(null);
    setCorrections([]);
    return true;
  }
  const wrongMode = !!preview?.extraction.spoken_mode && preview.extraction.spoken_mode !== "CREATE_ORDER";
  const chosen = corrections.filter((item) => !item.skipped);
  const clarificationNeeded = corrections.some((item, index) => {
    if (item.skipped) return false;
    const rawCandidate = preview?.matches[index]?.candidates.find((candidate) => candidate.product_id === item.productId);
    const product = rawCandidate ? liveProduct(rawCandidate) : undefined;
    if (!product || !item.action) return true;
    if (item.action === "REMOVE") return false;
    return !quantityForUnit(item.quantity.trim(), null, product.selling_unit);
  });

  function clearPreview() {
    setLiveTranscript("");
    setPreview(null);
    setCorrections([]);
    setTranscript("");
    setError("");
    setNotice("");
    setRecognizing(false);
    lastAutoCommitRef.current = null;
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
        quantity: product
          ? quantityForUnit(String(item.quantity ?? ""), item.quantity_unit, product.selling_unit)
          : "",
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

  async function whisperTranscribe(audio: Blob, signal: AbortSignal): Promise<string | null> {
    const form = new FormData();
    form.set("audio", audio, `order.${audioExtension(audio.type)}`);
    form.set("language", "auto");
    // DICTATE_FIELD → STT + Roman normalize only (no LLM extraction) — best for noisy shops.
    form.set("mode", "DICTATE_FIELD");
    const { response, timeout } = await requestPreview(form, signal);
    if (timeout.aborted) throw new Error("timeout");
    const parsed = await readVoiceResponse(response, "Could not clean the speech. Try again.");
    if (!parsed.ok) {
      setError(parsed.message);
      if (parsed.transcript) setTranscript(parsed.transcript);
      return null;
    }
    const data = parsed.data.data as { transcript?: string };
    const text = typeof data?.transcript === "string" ? data.transcript.trim() : "";
    return text || null;
  }

  async function previewAudio(audio: Blob, signal: AbortSignal) {
    clearPreview();
    if (audio.size > 3.9 * 1024 * 1024) {
      setError("This recording is too large. Record a shorter clip or search manually.");
      return;
    }
    setRecognizing(true);
    setNotice("Cleaning noisy speech…");
    let timeoutAborted = false;
    try {
      const cleaned = await whisperTranscribe(audio, signal);
      if (signal.aborted) return;
      if (!cleaned) return;

      setTranscript(cleaned);
      setLiveTranscript(cleaned);
      setNotice("Matching product…");

      if (tryAutoAddFromSpeech(cleaned)) return;

      // Ambiguous / weak match: show local pick list (no slow LLM needed).
      if (catalogue) {
        const suggestion = liveCatalogueSuggestions(catalogue, cleaned);
        if (suggestion.matches.length > 0) {
          setNotice("Pick the right item from the list, then tap Add.");
          return;
        }
      }

      // Last resort: full structured extraction for hard multi-item phrases.
      setNotice("Understanding speech…");
      const form = new FormData();
      form.set("transcript", cleaned);
      form.set("language", "auto");
      form.set("mode", "CREATE_ORDER");
      const { response, timeout } = await requestPreview(form, signal);
      timeoutAborted = timeout.aborted;
      const parsed = await readVoiceResponse(response, "Voice preview is unavailable. You can still add products manually.");
      if (signal.aborted) return;
      if (!parsed.ok) {
        setError(parsed.message);
        return;
      }
      applyServerPreview(parsed.data.data as OrderPreview);
    } catch {
      if (signal.aborted) return;
      setError(timeoutAborted ? "Voice processing timed out. Try again or add products manually."
        : "Could not process speech in this noise. Move closer to the phone and try again.");
    } finally {
      if (!signal.aborted) setRecognizing(false);
    }
  }

  async function previewTranscript(_finalTranscript: string, fallbackAudio: Blob, signal: AbortSignal) {
    // Noisy shop: ignore fragile browser transcript; always Whisper the clip.
    await previewAudio(fallbackAudio, signal);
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
        setError(`Choose the product and action for ${preview.extraction.items[index].product_name ?? "the unresolved product"}, or skip this line.`);
        return;
      }

      const quantity = action === "REMOVE" ? null :
        quantityForUnit(correction.quantity.trim(), null, product.selling_unit);
      if (quantity === "") {
        setError(`Enter a valid quantity in ${product.selling_unit} for ${product.name}.`);
        return;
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
    setNotice("Added to the bill.");
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Speak items</h2>
        <p className="text-sm text-muted-foreground">
          Noisy shop: tap mic → say one item close to the phone → mic stops → speech cleaned → item adds → Bill.
        </p>
      </div>
      {offline && <p className="text-sm text-muted-foreground">Reconnect to use voice billing.</p>}
      <div className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-3 sm:p-4">
        <VoiceRecorder
          key={recordingId}
          onAudio={previewAudio}
          onLiveTranscript={setLiveTranscript}
          onFinalSegment={handleFinalSegment}
          onTranscriptReady={previewTranscript}
          onReset={clearPreview}
          disabled={offline}
          quick
        />
      </div>
      {liveSuggestions && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Listening: “{liveSuggestions.cleanedTranscript}”</span>
            {catalogueStale && <span className="font-semibold text-amber-900">Catalogue may be stale</span>}
          </div>
          {liveSuggestions.requestedQuantity && (
            <p className="text-xs font-medium">
              Heard quantity: {liveSuggestions.requestedQuantity} {liveSuggestions.requestedUnit ?? ""}
            </p>
          )}
          {liveSuggestions.matches.length > 0 ? (
            <>
              <p className="text-xs font-medium text-foreground">
                Similar items — tap Add on the right one
              </p>
              <ul className="divide-y divide-border">
                {liveSuggestions.matches.map((product) => {
                  const heardQty = liveSuggestions.requestedQuantity
                    ? quantityForUnit(
                      String(liveSuggestions.requestedQuantity),
                      liveSuggestions.requestedUnit,
                      product.selling_unit,
                    )
                    : "";
                  // Default 1 when qty not heard — worker can edit on the bill line.
                  const addQty = heardQty || "1";
                  return (
                    <li key={product.product_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium">{productLabel(product)}</p>
                        <p className="text-xs text-muted-foreground">
                          {product.sku_code} · {formatInr(product.selling_price)} per {product.selling_unit}
                          {" · qty "}{addQty}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="min-h-11 min-w-16 shrink-0 rounded-md border bg-background px-3 text-sm font-semibold"
                        aria-label={`Add ${productLabel(product)}`}
                        onClick={() => {
                          const result = onApply([{ action: "ADD", product: liveProduct(product), quantity: addQty }]);
                          if (result) setError(result);
                          else {
                            setError("");
                            setNotice(`Added ${productLabel(product)} (${addQty} ${product.selling_unit}).`);
                            setLiveTranscript("");
                          }
                        }}
                      >
                        Add
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : liveSuggestions.query ? (
            <p className="text-xs text-muted-foreground">No matching catalogue product yet for “{liveSuggestions.query}”.</p>
          ) : null}
        </div>
      )}
      {recognizing && <p className="text-sm text-muted-foreground">Matching spoken items to the catalogue…</p>}
      {error && <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <button className="min-h-11 rounded-md border px-3 text-sm font-semibold" type="button" onClick={onManual}>Find products manually</button>
      </div>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-950">{notice}</p>}
      {transcript && <div className="rounded-lg bg-muted p-3">
        <h3 className="text-sm font-semibold">What we heard</h3>
        <p className="mt-1 whitespace-pre-wrap text-sm">{transcript}</p>
      </div>}
      {wrongMode && <p role="alert" className="text-sm">This sounds like a different task. Record items for this bill.</p>}
      {preview?.extraction.items.length === 0 && <p role="status" className="text-sm">No products were recognized. Try another recording or find products manually.</p>}
      {!wrongMode && chosen.length > 0 && (
        <p role="status" className={`rounded-lg p-3 text-sm font-semibold ${clarificationNeeded ? "bg-amber-50 text-amber-950" : "bg-blue-50 text-blue-950"}`}>
          {clarificationNeeded ? "Choose the product and quantity below." : "Ready to add to this bill."}
        </p>
      )}
      {!wrongMode && preview?.extraction.items.map((item, index) => {
        const match = preview.matches[index];
        const correction = corrections[index];
        if (!correction) return null;
        const rawCandidate = match?.candidates.find((candidate) => candidate.product_id === correction.productId);
        const product = rawCandidate ? liveProduct(rawCandidate) : undefined;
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
                      {match.candidates.length > 1 && !correction.productId ? "Multiple matches — pick one" : "Product"}
                    </legend>
                    {match.candidates.map((raw) => {
                      const candidate = liveProduct(raw);
                      return (
                        <label key={candidate.product_id} className="flex min-h-11 items-center gap-3 rounded-md border p-2 text-sm has-checked:border-primary has-checked:bg-accent">
                          <input type="radio" name={`variant-${index}`} checked={candidate.product_id === correction.productId}
                            onChange={() => updateCorrection(index, {
                              productId: candidate.product_id,
                              quantity: quantityForUnit(String(item.quantity ?? ""), item.quantity_unit, candidate.selling_unit),
                            })} />
                          <span className="min-w-0">
                            <span className="block font-medium">{productLabel(candidate)}</span>
                            <span className="block break-words text-muted-foreground">
                              {candidate.sku_code} · {formatInr(candidate.selling_price)} per {candidate.selling_unit}
                            </span>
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
                  <input className={inputClass} value={correction.quantity}
                    onChange={(event) => updateCorrection(index, { quantity: event.target.value })}
                    inputMode={product && isCountableUnit(product.selling_unit) ? "numeric" : "decimal"} />
                </label>}
              </>
            )}
          </div>
        );
      })}
      {!wrongMode && chosen.length > 0 &&
        <button className={primary} type="button" disabled={clarificationNeeded} onClick={applyChanges}>
          Add to bill
        </button>}
    </Card>
  );
}
