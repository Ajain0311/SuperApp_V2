"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { hasUnsupportedScript, normalizeTextToIndianEnglish } from "@/lib/voice-field";

type BrowserSpeechResult = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
type BrowserSpeechEvent = {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechResult>;
};
type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => BrowserSpeechRecognition;
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
};

/** Final-segment handler result for quick billing. */
export type FinalSegmentResult = "continue" | "stop";

const maxSecondsQuick = 45;
const maxSecondsDefault = 60;
let microphoneOwner: AbortController | undefined;

export function VoiceRecorder({
  onAudio,
  onLiveTranscript,
  onFinalSegment,
  onTranscriptReady,
  onReset,
  disabled = false,
  quick = false,
  compactLabel,
}: {
  onAudio: (audio: Blob, signal: AbortSignal) => Promise<void>;
  onLiveTranscript?: (text: string) => void;
  /**
   * Fired only for finalized browser speech (never interim).
   * Return "stop" to end the mic immediately and skip slow server STT/extraction.
   */
  onFinalSegment?: (text: string) => FinalSegmentResult | void;
  onTranscriptReady?: (transcript: string, fallbackAudio: Blob, signal: AbortSignal) => Promise<void>;
  onReset?: () => void;
  disabled?: boolean;
  quick?: boolean;
  compactLabel?: string;
}) {
  const [state, setState] = useState<"idle" | "permission" | "recording" | "stopping" | "processing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [audio, setAudio] = useState<Blob>();
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder>(null);
  const recognition = useRef<BrowserSpeechRecognition | null>(null);
  const liveTextRef = useRef("");
  const finalsRef = useRef<string[]>([]);
  const recognitionErrorRef = useRef(false);
  const sessionActiveRef = useRef(false);
  /** When true, stop without Groq/server processing — local path already handled the utterance. */
  const localHandledRef = useRef(false);
  const stream = useRef<MediaStream>(null);
  const request = useRef<AbortController>(null);
  const capture = useRef<AbortController>(null);
  const previewUrl = useRef("");
  const maxSeconds = quick ? maxSecondsQuick : maxSecondsDefault;

  useEffect(() => () => {
    sessionActiveRef.current = false;
    capture.current?.abort();
    request.current?.abort();
    try { recognition.current?.abort(); } catch { /* ignore */ }
    stream.current?.getTracks().forEach((track) => track.stop());
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  useEffect(() => {
    if (state !== "recording") return;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((performance.now() - startedAt) / 1000);
      setSeconds(Math.min(elapsed, maxSeconds));
      if (elapsed >= maxSeconds && recorder.current?.state === "recording") {
        sessionActiveRef.current = false;
        recorder.current.stop();
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [state, maxSeconds]);

  /** Stop mic and skip server STT (local path already finished). */
  function finishLocally() {
    localHandledRef.current = true;
    sessionActiveRef.current = false;
    try { recognition.current?.stop(); } catch { /* ignore */ }
    if (recorder.current?.state === "recording") {
      setState("stopping");
      recorder.current.stop();
    } else {
      setState("idle");
    }
  }

  /** Stop mic but keep the short clip for Whisper STT (noisy-store path). */
  function finishForWhisper() {
    localHandledRef.current = false;
    sessionActiveRef.current = false;
    try { recognition.current?.stop(); } catch { /* ignore */ }
    if (recorder.current?.state === "recording") {
      setState("stopping");
      recorder.current.stop();
    }
  }

  function attachSpeechRecognition(controller: AbortController) {
    if (!onLiveTranscript && !onTranscriptReady && !onFinalSegment) return;
    const w = window as SpeechRecognitionWindow;
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) {
      recognitionErrorRef.current = true;
      return;
    }

    const startRecognition = () => {
      if (!sessionActiveRef.current || controller.signal.aborted || localHandledRef.current) return;
      try {
        const speech = new Recognition();
        // Single-utterance mode for quick billing: ends after one phrase → faster add.
        speech.continuous = !quick;
        speech.interimResults = true;
        // Live hint only (commit path is Whisper). Prefer Hindi-India when available.
        speech.lang = quick ? "hi-IN" : "en-IN";
        speech.onresult = (event) => {
          if (controller.signal.aborted || !sessionActiveRef.current || localHandledRef.current) return;
          const finals: string[] = [];
          let interim = "";
          for (let i = 0; i < event.results.length; i++) {
            const row = event.results[i];
            const seg = row?.[0]?.transcript?.trim();
            if (!seg) continue;
            if (row.isFinal) finals.push(seg);
            else interim = seg;
          }

          if (finals.length > finalsRef.current.length) {
            const fresh = finals.slice(finalsRef.current.length);
            finalsRef.current = finals;
            for (const raw of fresh) {
              const normalized = normalizeTextToIndianEnglish(raw);
              if (!normalized || hasUnsupportedScript(normalized)) continue;
              // Quick/noisy billing: stop on first final and send clip to Whisper (do not trust browser text).
              if (quick) {
                liveTextRef.current = normalized;
                onLiveTranscript?.(normalized);
                onFinalSegment?.(normalized);
                finishForWhisper();
                return;
              }
              const action = onFinalSegment?.(normalized) ?? "continue";
              if (action === "stop") {
                finishLocally();
                return;
              }
            }
          }

          const display = normalizeTextToIndianEnglish([...finals, interim].filter(Boolean).join(" ").trim());
          if (display && !hasUnsupportedScript(display)) {
            liveTextRef.current = display;
            onLiveTranscript?.(display);
          }
        };
        speech.onerror = () => {
          recognitionErrorRef.current = true;
        };
        speech.onend = () => {
          if (localHandledRef.current || controller.signal.aborted) return;
          // Quick mode: utterance ended — stop mic and let Whisper process the clip.
          if (quick) {
            if (recorder.current?.state === "recording") finishForWhisper();
            return;
          }
          // Non-quick: restart while session stays open (Android pause handling).
          if (sessionActiveRef.current) {
            window.setTimeout(() => startRecognition(), 120);
          }
        };
        recognition.current = speech;
        speech.start();
      } catch {
        recognitionErrorRef.current = true;
      }
    };

    startRecognition();
  }

  async function start() {
    onReset?.();
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("Microphone recording requires a supported browser and HTTPS or localhost.");
      return;
    }
    const controller = new AbortController();
    if (microphoneOwner && !microphoneOwner.signal.aborted) {
      setError("Stop or cancel the current recording first.");
      return;
    }
    microphoneOwner = controller;
    const release = () => {
      if (microphoneOwner === controller) microphoneOwner = undefined;
    };
    controller.signal.addEventListener("abort", release, { once: true });
    capture.current = controller;
    setState("permission");
    setError("");
    setAudio(undefined);
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = "";
    setPreview("");
    setSeconds(0);
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (controller.signal.aborted) {
        microphone.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = microphone;
      const preferredMimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((type) => MediaRecorder.isTypeSupported(type));
      // Slightly higher bitrate helps Whisper in noisy kirana audio without large uploads.
      const current = new MediaRecorder(microphone, {
        audioBitsPerSecond: quick ? 64000 : 34000,
        ...(preferredMimeType && { mimeType: preferredMimeType }),
      });
      recorder.current = current;
      const chunks: Blob[] = [];
      current.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      current.onstop = () => {
        sessionActiveRef.current = false;
        release();
        try { recognition.current?.stop(); } catch { /* ignore */ }
        microphone.getTracks().forEach((track) => track.stop());
        if (controller.signal.aborted) return;

        // Local match already added (or showed pick list) — skip slow Groq/server path.
        if (localHandledRef.current) {
          localHandledRef.current = false;
          setAudio(undefined);
          if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
          previewUrl.current = "";
          setPreview("");
          setState("idle");
          return;
        }

        const recording = new Blob(chunks, { type: current.mimeType || chunks[0]?.type || "audio/webm" });
        if (recording.size > 3.9 * 1024 * 1024) {
          setError("This recording is too large. Record a shorter clip and try again.");
        } else if (recording.size) {
          if (!compactLabel) {
            previewUrl.current = URL.createObjectURL(recording);
            setPreview(previewUrl.current);
          }
          setAudio(recording);
          if (quick) {
            void transcribe(recording);
            return;
          }
        } else setError("No audio was recorded. Try again.");
        setState("idle");
      };
      current.onerror = () => {
        sessionActiveRef.current = false;
        localHandledRef.current = false;
        controller.abort();
        try { recognition.current?.abort(); } catch { /* ignore */ }
        microphone.getTracks().forEach((track) => track.stop());
        setError("Recording stopped unexpectedly. Try again.");
        setState("idle");
      };
      liveTextRef.current = "";
      finalsRef.current = [];
      recognitionErrorRef.current = false;
      localHandledRef.current = false;
      sessionActiveRef.current = true;
      attachSpeechRecognition(controller);
      current.start();
      setState("recording");
    } catch (cause) {
      sessionActiveRef.current = false;
      release();
      stream.current?.getTracks().forEach((track) => track.stop());
      if (controller.signal.aborted) return;
      const name = cause instanceof DOMException ? cause.name : "";
      const message =
        name === "NotAllowedError"
          ? "Allow microphone access in your browser settings, then try again."
          : name === "NotFoundError"
            ? "No microphone was found on this device. Connect a microphone or enter details manually."
            : name === "NotReadableError"
              ? "Your microphone is busy in another app. Close the other app and try again."
              : name === "SecurityError"
                ? "Microphone access requires a secure HTTPS connection."
                : "Could not start the microphone. Check that it is connected or enter details manually.";
      setError(message);
      setState("idle");
    }
  }

  function cancel() {
    sessionActiveRef.current = false;
    localHandledRef.current = false;
    capture.current?.abort();
    request.current?.abort();
    try { recognition.current?.abort(); } catch { /* ignore */ }
    liveTextRef.current = "";
    finalsRef.current = [];
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    setAudio(undefined);
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = "";
    setPreview("");
    setState("idle");
    setError("");
    onReset?.();
  }

  async function transcribe(recording = audio) {
    if (!recording) return;
    const controller = new AbortController();
    request.current = controller;
    setState("processing");
    setError("");
    try {
      const liveText = liveTextRef.current.trim();
      if (onTranscriptReady && liveText && !recognitionErrorRef.current && !hasUnsupportedScript(liveText)) {
        await onTranscriptReady(liveText, recording, controller.signal);
      } else {
        await onAudio(recording, controller.signal);
      }
      if (compactLabel && !controller.signal.aborted) {
        setAudio(undefined);
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = "";
        setPreview("");
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not process the recording. Try again.");
    } finally {
      if (!controller.signal.aborted) setState("idle");
    }
  }

  const button = "min-h-11 rounded-md border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
  const recordButton = quick
    ? `${button} inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border-primary bg-primary px-5 text-lg text-primary-foreground sm:w-auto`
    : button;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {state === "recording" ? <>
          <button type="button" className={recordButton} onClick={() => {
            sessionActiveRef.current = false;
            setState("stopping");
            recorder.current?.stop();
          }}>{quick && <Square size={20} aria-hidden="true" />} Stop</button>
          {quick && <span role="status" className="text-sm font-semibold text-emerald-800">Listening… speak then pause</span>}
          <span role="timer" className="tabular-nums text-xs text-muted-foreground">{seconds}s / {maxSeconds}s</span>
        </> : null}
        {state === "idle" && <button type="button" aria-label={compactLabel ?? "Start microphone"} title={compactLabel} className={compactLabel ? "inline-grid size-11 shrink-0 place-items-center rounded-md border border-input text-primary" : recordButton} disabled={disabled} onClick={() => void start()}>
          {quick && <Mic size={24} aria-hidden="true" />}{!compactLabel && (audio ? "Speak again" : "Tap to speak")}
        </button>}
        {state !== "idle" || audio ? <button type="button" className={button} disabled={disabled && state === "idle"} onClick={cancel}>Cancel</button> : null}
        {state === "idle" && audio && (!quick || error) && <button type="button" className={`${button} bg-primary text-primary-foreground`} disabled={disabled} onClick={() => void transcribe()}>{error ? "Retry transcription" : "Transcribe"}</button>}
        {state === "permission" && <span role="status">Waiting for microphone permission…</span>}
        {state === "stopping" && <span role="status">Cleaning speech…</span>}
        {state === "processing" && <span role="status">Matching product…</span>}
      </div>
      {quick && !compactLabel && state === "idle" && !disabled && !audio && !error && (
        <p className="text-sm text-muted-foreground">
          Noisy shop mode: tap mic → speak one item → mic stops → Whisper cleans speech → item adds.
        </p>
      )}
      {!compactLabel && !quick && audio && preview && <audio controls src={preview} className="max-w-full" aria-label="Recording preview" />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
