"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { InventoryCatalogue } from "@/components/inventory-catalogue";

const InventoryVoice = dynamic(() => import("@/components/inventory-voice").then((m) => m.InventoryVoice));
const ManualProductEntry = dynamic(() => import("@/components/manual-product-entry").then((m) => m.ManualProductEntry));

const views = [
  ["products", "Products & stock"],
  ["voice", "Add or update by voice"],
  ["manual", "Add product manually"],
] as const;
type View = (typeof views)[number][0];

export function AdminInventory() {
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<View>("products");
  const [opened, setOpened] = useState<View[]>(["products"]);

  function open(next: View) {
    setView(next);
    setOpened((previous) => previous.includes(next) ? previous : [...previous, next]);
  }

  function refresh() {
    setRevision((current) => current + 1);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Store inventory</h1>
        <div role="group" aria-label="Inventory sections" className="mt-4 flex flex-wrap gap-2">
          {views.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => open(key)}
              className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
              {label}
            </button>
          ))}
        </div>
      </div>
      <div hidden={view !== "products"}>
        <a href="#stock-history" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">Stock history</a>
        <InventoryCatalogue revision={revision} />
      </div>
      {opened.includes("voice") && <div hidden={view !== "voice"}><InventoryVoice onSaved={refresh}
        onManual={(registerProduct) => open(registerProduct ? "manual" : "products")} /></div>}
      {opened.includes("manual") && <div hidden={view !== "manual"}><ManualProductEntry onSaved={refresh} /></div>}
    </div>
  );
}
