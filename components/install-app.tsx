"use client";

import { useEffect, useState } from "react";

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt>();
  const [showGuidance, setShowGuidance] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    function onInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    }

    function onInstalled() {
      setInstallPrompt(undefined);
      setStandalone(true);
    }

    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const frame = window.requestAnimationFrame(() => setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    ));

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Offline support could not start.", error);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  if (standalone) return null;

  return (
    <aside aria-label="App installation" className="border-b border-border bg-card px-4 py-2 print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          aria-expanded={installPrompt ? undefined : showGuidance}
          className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted"
          onClick={() => {
            if (!installPrompt) {
              setShowGuidance((value) => !value);
              return;
            }
            setInstallPrompt(undefined);
            void installPrompt.prompt().catch((error: unknown) => {
              console.error("App installation could not start.", error);
            });
          }}
        >
          Install app
        </button>
        {showGuidance && <p className="text-sm text-muted-foreground">Android · Open the browser menu and tap Install app or Add to Home screen. iPhone or iPad · Open Safari, tap Share, then Add to Home Screen.</p>}
      </div>
    </aside>
  );
}
