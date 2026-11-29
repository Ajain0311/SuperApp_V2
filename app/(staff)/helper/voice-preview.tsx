import { useState } from "react";
import { VoiceRecorder } from "@/components/voice-recorder";
import { audioExtension, productLabel, readVoiceResponse, type Candidate, type VoicePreview } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
import { formatInr } from "@/lib/billing-money";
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
  if (Number(product.quantity_on_hand) === 0) return "Out of stock";
  return `${product.quantity_on_hand} ${product.selling_unit} available`;
}

export function HelperVoicePreview({ onApply, offline = false, onManual }: {
  onApply: (changes: VoiceOrderChange[]) => string | undefined | void;
  offline?: boolean;
  onManual: () => void;
}) {
  const [language, setLanguage] = useState("hinglish");
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [recognizing, setRecognizing] = useState(false);
  const [recordingId, setRecordingId] = useState(0);

  const wrongMode = !!preview?.extraction.spoken_mode && preview.extraction.spoken_mode !== "CREATE_ORDER";
  const chosen = corrections.filter((item) => !item.skipped);
  const clarificationNeeded = corrections.some((item, index) => {
    if (item.skipped) return false;
    const product = preview?.matches[index]?.candidates.find((candidate) => candidate.product_id === item.productId);
    return !product || !item.action || (item.action !== "REMOVE" &&
      !normalizeVoiceOrderQuantity(item.quantity.trim(), product.selling_unit, product.selling_unit));
  });

  function clearPreview() {
    setPreview(null);
    setCorrections([]);
    setTranscript("");
    setError("");
    setNotice("");
    setRecognizing(false);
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
    form.set("language", language);
    form.set("mode", "CREATE_ORDER");

    const timeout = AbortSignal.timeout(50_000);
    try {
      const response = await fetch("/api/voice/preview", {
        method: "POST",
        body: form,
        signal: AbortSignal.any([signal, timeout]),
      });
      const parsed = await readVoiceResponse(response, "Voice preview is unavailable. You can still add products manually.");
      if (signal.aborted) return;
      if (!parsed.ok) {
        if (parsed.transcript) setTranscript(parsed.transcript);
        setError(parsed.message);
        return;
      }

      const data: OrderPreview = parsed.data.data;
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
    } catch {
      if (signal.aborted) return;
      setError(timeout.aborted ? "Voice processing timed out. Try again or add products manually."
        : "Could not load the voice preview. Try again or add products manually.");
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
      const product = preview.matches[index]?.candidates.find((candidate) => candidate.product_id === correction.productId);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Add products by voice</h2>
        <label className="flex flex-wrap items-center gap-2 text-sm">
        Recording language
        <select value={language} onChange={(event) => setLanguage(event.target.value)} className={inputClass}>
          <option value="hinglish">Hinglish</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
        </label>
      </div>
      {language === "en"
        ? <p className="text-sm text-muted-foreground">Say the product, pack size and quantity. For example, “Two 500 g packs of atta.”</p>
        : <p className="text-sm text-muted-foreground" lang={language === "hi" ? "hi" : "hi-Latn"}>
          {language === "hi" ? "नाम, पैक का आकार और मात्रा बोलें। जैसे, ‘500 ग्राम आटे के दो पैकेट।’" : "Product ka naam, pack size aur quantity boliye. Jaise, “500 gram atta ke do packets.”"}
        </p>}
      {offline && <p className="text-sm text-muted-foreground">Reconnect to send a recording.</p>}
      <VoiceRecorder key={recordingId} onAudio={previewAudio} onReset={clearPreview} disabled={offline} quick />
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
          {clarificationNeeded ? "Check the product choices, actions and quantities below." : "Ready to add to this draft."}
        </p>
      )}
      {!wrongMode && preview?.extraction.items.map((item, index) => {
        const match = preview.matches[index];
        const correction = corrections[index];
        if (!correction) return null;
        const product = match?.candidates.find((candidate) => candidate.product_id === correction.productId);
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
                    {match.candidates.map((candidate) => (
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
                    ))}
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
