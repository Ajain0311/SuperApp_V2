"use client";

import { useState } from "react";
import { VoiceRecorder } from "@/components/voice-recorder";
import { operationError, productLabel, type VoicePreview } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";

export function HelperVoicePreview() {
  const [language, setLanguage] = useState("hinglish");
  const [preview, setPreview] = useState<VoicePreview | null>(null);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");

  function clearPreview() {
    setPreview(null);
    setTranscript("");
    setError("");
  }

  async function previewAudio(audio: Blob, signal: AbortSignal) {
    clearPreview();
    const form = new FormData();
    const extension = audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm";
    form.set("audio", audio, `order.${extension}`);
    form.set("language", language);
    form.set("mode", "CREATE_ORDER");

    try {
      const response = await fetch("/api/voice/preview", { method: "POST", body: form, signal });
      const payload = await response.json();
      if (signal.aborted) return;
      if (response.ok) {
        setPreview(payload.data);
        setTranscript(payload.data.transcript);
      } else {
        setTranscript(payload.transcript ?? "");
        setError(operationError(payload.error?.code, "Voice preview is unavailable. Try again later."));
      }
    } catch {
      if (!signal.aborted) setError("Could not load the voice preview.");
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">Preview a customer order by voice</h2>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Recording language
        <select value={language} onChange={(event) => setLanguage(event.target.value)} className="rounded-md border bg-background px-2 py-1">
          <option value="hinglish">Hinglish</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
      </label>
      <VoiceRecorder onAudio={previewAudio} onReset={clearPreview} />
      {error && <p role="alert" className="text-sm">{error}</p>}
      {transcript && <p className="whitespace-pre-wrap text-sm">{transcript}</p>}
      {preview?.extraction.spoken_mode && preview.extraction.spoken_mode !== "CREATE_ORDER" &&
        <p role="alert">This recording sounds like a different operation. Record a customer order to continue.</p>}
      {preview?.extraction.items.length === 0 && <p>No products were recognized.</p>}
      {preview?.extraction.items.map((item, index) => {
        const match = preview.matches[index];
        return (
          <div key={index} className="space-y-2 rounded-md border p-3">
            <p className="font-medium">{item.product_name ?? "Unresolved product"}</p>
            {match?.candidates.length ? (
              <label className="grid gap-1 text-sm">Product variant
                <select defaultValue={match.selectedProductId ?? ""} className="rounded-md border bg-background px-2 py-1">
                  <option value="">Choose the exact SKU</option>
                  {match.candidates.map((candidate) => (
                    <option key={candidate.product_id} value={candidate.product_id}>{productLabel(candidate)} · {candidate.sku_code}</option>
                  ))}
                </select>
              </label>
            ) : <p className="text-sm">No matching catalogue product.</p>}
            <label className="grid gap-1 text-sm">Quantity {item.quantity_unit ? `(${item.quantity_unit})` : ""}
              <input defaultValue={item.quantity ?? ""} inputMode="decimal" className="rounded-md border bg-background px-2 py-1" />
            </label>
          </div>
        );
      })}
    </Card>
  );
}
