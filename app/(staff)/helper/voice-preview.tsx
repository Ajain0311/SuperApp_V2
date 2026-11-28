import { useState } from "react";
import { VoiceRecorder } from "@/components/voice-recorder";
import { operationError, productLabel, type Candidate, type VoicePreview } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";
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

export function HelperVoicePreview({ onApply }: {
  onApply: (changes: VoiceOrderChange[]) => string | undefined | void;
}) {
  const [language, setLanguage] = useState("hinglish");
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const wrongMode = !!preview?.extraction.spoken_mode && preview.extraction.spoken_mode !== "CREATE_ORDER";

  function clearPreview() {
    setPreview(null);
    setCorrections([]);
    setTranscript("");
    setError("");
    setNotice("");
  }

  async function previewAudio(audio: Blob, signal: AbortSignal) {
    clearPreview();
    const form = new FormData();
    const extension = audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm";
    form.set("audio", audio, `order.${extension}`);
    form.set("language", language);
    form.set("mode", "CREATE_ORDER");

    const timeout = AbortSignal.timeout(50_000);
    try {
      const response = await fetch("/api/voice/preview", {
        method: "POST",
        body: form,
        signal: AbortSignal.any([signal, timeout]),
      });
      const payload = await response.json();
      if (signal.aborted) return;
      if (!response.ok) {
        setTranscript(payload.transcript ?? "");
        setError(operationError(payload.error?.code, "Voice preview is unavailable. You can still add products manually."));
        return;
      }

      const data: OrderPreview = payload.data;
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
    setNotice("Voice changes applied to this draft.");
  }

  return (
    <Card className="space-y-4 p-4">
      <h2 className="text-lg font-semibold">Edit this draft by voice</h2>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Recording language
        <select value={language} onChange={(event) => setLanguage(event.target.value)} className={inputClass}>
          <option value="hinglish">Hinglish</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
      </label>
      <VoiceRecorder onAudio={previewAudio} onReset={clearPreview} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {transcript && <p className="whitespace-pre-wrap text-sm">{transcript}</p>}
      {wrongMode && <p role="alert" className="text-sm">This sounds like a different operation. Record changes for this customer order.</p>}
      {preview?.extraction.items.length === 0 && <p className="text-sm">No products were recognized.</p>}
      {!wrongMode && preview?.extraction.items.map((item, index) => {
        const match = preview.matches[index];
        const correction = corrections[index];
        if (!correction) return null;
        const product = match?.candidates.find((candidate) => candidate.product_id === correction.productId);
        return (
          <div key={index} className="space-y-2 rounded-md border p-3">
            <p className="font-medium">{item.product_name ?? "Unresolved product"}</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={correction.skipped} onChange={(event) => updateCorrection(index, { skipped: event.target.checked })} />
              Skip this line
            </label>
            {!correction.skipped && (
              <>
                {match?.candidates.length ? (
                  <label className="grid gap-1 text-sm">Product variant
                    <select className={inputClass} value={correction.productId} onChange={(event) => {
                      const selected = match.candidates.find((candidate) => candidate.product_id === event.target.value);
                      updateCorrection(index, {
                        productId: selected?.product_id ?? "",
                        quantity: selected ? normalizeVoiceOrderQuantity(item.quantity, item.quantity_unit, selected.selling_unit) : "",
                      });
                    }}>
                      <option value="">Choose the exact SKU</option>
                      {match.candidates.map((candidate) => (
                        <option key={candidate.product_id} value={candidate.product_id}>{productLabel(candidate)} ({candidate.sku_code})</option>
                      ))}
                    </select>
                  </label>
                ) : <p className="text-sm">No matching product. Skip this line and search the catalogue manually.</p>}
                {product && <p className="text-sm">Price ₹{product.selling_price} per {product.selling_unit}
                  {product.quantity_on_hand !== null && Number(product.quantity_on_hand) === 0 && " · Out of stock"}
                </p>}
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
                  <input className={inputClass} value={correction.quantity} onChange={(event) => updateCorrection(index, { quantity: event.target.value })} inputMode={product?.selling_unit === "pc" ? "numeric" : "decimal"} />
                </label>}
              </>
            )}
          </div>
        );
      })}
      {!wrongMode && corrections.some((correction) => !correction.skipped) &&
        <button className="min-h-11 rounded-md border px-4 py-2 text-sm font-semibold" type="button" onClick={applyChanges}>
          Apply changes to draft
        </button>}
    </Card>
  );
}
