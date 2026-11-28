"use client";

import { useEffect, useState } from "react";

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt>();

  useEffect(() => {
    function onInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    }

    function onInstalled() {
      setInstallPrompt(undefined);
    }

    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Offline support could not start.", error);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!installPrompt) return null;

  return (
    <aside aria-label="App installation" className="border-b border-border bg-card px-4 py-2">
      <div className="mx-auto flex max-w-6xl justify-end">
        <button
          type="button"
          className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted"
          onClick={() => {
            setInstallPrompt(undefined);
            void installPrompt.prompt().catch((error: unknown) => {
              console.error("App installation could not start.", error);
            });
          }}
        >
          Install app
        </button>
      </div>
    </aside>
  );
}
