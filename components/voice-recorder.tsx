"use client";

import { useEffect, useRef, useState } from "react";

const maxSeconds = 60;

export function VoiceRecorder({ onAudio, onReset, disabled = false }: {
  onAudio: (audio: Blob, signal: AbortSignal) => Promise<void>;
  onReset?: () => void;
  disabled?: boolean;
}) {
  const [state, setState] = useState<"idle" | "permission" | "recording" | "stopping" | "processing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [audio, setAudio] = useState<Blob>();
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder>(null);
  const stream = useRef<MediaStream>(null);
  const request = useRef<AbortController>(null);
  const capture = useRef<AbortController>(null);
  const previewUrl = useRef("");

  useEffect(() => () => {
    capture.current?.abort();
    request.current?.abort();
    stream.current?.getTracks().forEach((track) => track.stop());
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  useEffect(() => {
    if (state !== "recording") return;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((performance.now() - startedAt) / 1000);
      setSeconds(Math.min(elapsed, maxSeconds));
      if (elapsed >= maxSeconds && recorder.current?.state === "recording") recorder.current.stop();
    }, 200);
    return () => window.clearInterval(timer);
  }, [state]);

  async function start() {
    onReset?.();
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("Microphone recording requires a supported browser and HTTPS or localhost.");
      return;
    }
    const controller = new AbortController();
    capture.current = controller;
    setState("permission");
    setError("");
    setAudio(undefined);
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = "";
    setPreview("");
    setSeconds(0);
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (controller.signal.aborted) {
        microphone.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = microphone;
      const preferredMimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find((type) => MediaRecorder.isTypeSupported(type));
      const current = new MediaRecorder(microphone, {
        audioBitsPerSecond: 34000,
        ...(preferredMimeType && { mimeType: preferredMimeType }),
      });
      recorder.current = current;
      const chunks: Blob[] = [];
      current.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      current.onstop = () => {
        microphone.getTracks().forEach((track) => track.stop());
        if (controller.signal.aborted) return;
        const recording = new Blob(chunks, { type: current.mimeType || chunks[0]?.type || "audio/webm" });
        if (recording.size) {
          previewUrl.current = URL.createObjectURL(recording);
          setPreview(previewUrl.current);
          setAudio(recording);
        } else setError("No audio was recorded. Try again.");
        setState("idle");
      };
      current.onerror = () => {
        controller.abort();
        microphone.getTracks().forEach((track) => track.stop());
        setError("Recording stopped unexpectedly. Try again.");
        setState("idle");
      };
      current.start();
      setState("recording");
    } catch (cause) {
      stream.current?.getTracks().forEach((track) => track.stop());
      if (controller.signal.aborted) return;
      const denied = cause instanceof DOMException && cause.name === "NotAllowedError";
      setError(denied ? "Allow microphone access in your browser settings, then try again." : "Could not start the microphone. Check that it is connected.");
      setState("idle");
    }
  }

  function cancel() {
    capture.current?.abort();
    request.current?.abort();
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

  async function transcribe() {
    if (!audio) return;
    const controller = new AbortController();
    request.current = controller;
    setState("processing");
    setError("");
    try {
      await onAudio(audio, controller.signal);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not process the recording. Try again.");
    } finally {
      if (!controller.signal.aborted) setState("idle");
    }
  }

  const button = "min-h-11 rounded-md border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {state === "recording" ? <>
          <button type="button" className={button} onClick={() => {
            setState("stopping");
            recorder.current?.stop();
          }}>Stop recording</button>
          <span role="timer" className="tabular-nums">{seconds}s / {maxSeconds}s</span>
        </> : null}
        {state === "idle" && <button type="button" className={button} disabled={disabled} onClick={() => void start()}>{audio ? "Record again" : "Start recording"}</button>}
        {state !== "idle" || audio ? <button type="button" className={button} disabled={disabled && state === "idle"} onClick={cancel}>Cancel</button> : null}
        {state === "idle" && audio && <button type="button" className={`${button} bg-primary text-primary-foreground`} disabled={disabled} onClick={() => void transcribe()}>{error ? "Retry transcription" : "Transcribe"}</button>}
        {state === "permission" && <span role="status">Waiting for microphone permission…</span>}
        {state === "processing" && <span role="status">Processing recording…</span>}
      </div>
      {audio && preview && <audio controls src={preview} className="max-w-full" aria-label="Recording preview" />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
