"use client";

import { useRef, useState } from "react";
import { VoiceRecorder } from "./voice-recorder";
import { audioExtension, readVoiceResponse } from "./inventory-model";
import { normalizeDictation, type DictationKind } from "@/lib/voice-field";

type Props = {
  label: string; kind?: DictationKind; unit?: string; disabled?: boolean;
} & ({ name: string; onFill?: never } | { name?: never; onFill: (value: string) => void });

export function FieldMic({ label, kind = "text", unit, disabled, name, onFill }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const requestSeq = useRef(0);
  const [filled, setFilled] = useState(false);
  async function dictate(audio: Blob, signal: AbortSignal) {
    const seq = ++requestSeq.current;
    const form = new FormData();
    form.set("mode", "DICTATE_FIELD");
    form.set("audio", audio, `field.${audioExtension(audio.type)}`);
    const response = await fetch("/api/voice/preview", { method: "POST", body: form, signal });
    const result = await readVoiceResponse(response, "Could not fill this field. Try again or type the value.");
    if (!result.ok) throw new Error(result.message);
    if (signal.aborted || seq !== requestSeq.current) return;
    const text = result.data?.data?.transcript;
    const value = typeof text === "string" ? normalizeDictation(text, kind, unit) : null;
    if (!value) throw new Error(`Could not recognize ${label.toLowerCase()} in Indian English. Try again or type it.`);
    if (onFill) onFill(value);
    else {
      const field = container.current?.closest("form")?.elements.namedItem(name);
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || field.matches(":disabled")) return;
      if (field.maxLength >= 0 && value.length > field.maxLength) throw new Error("Recording is too long for this field.");
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    setFilled(true);
  }
  return <div ref={container} className="inline-flex items-center gap-1">
    <VoiceRecorder quick compactLabel={`Dictate ${label}`} disabled={disabled} onAudio={dictate} onReset={() => {
      ++requestSeq.current;
      setFilled(false);
    }} />
    {filled && <span role="status" className="text-xs text-muted-foreground">Filled</span>}
  </div>;
}
