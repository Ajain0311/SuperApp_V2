"use client";

import { useState } from "react";
import { InventoryCatalogue } from "@/components/inventory-catalogue";
import { InventoryVoice } from "@/components/inventory-voice";
import { ManualProductEntry } from "@/components/manual-product-entry";

export function AdminInventory() {
  const [revision, setRevision] = useState(0);
  function refresh() {
    setRevision((current) => current + 1);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Store inventory</h1>
        <nav aria-label="Inventory sections" className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-primary underline">
          <a href="#catalogue">Catalogue</a>
          <a href="#voice-inventory">Voice inventory</a>
          <a href="#manual-product-title">Manual registration</a>
          <a href="#stock-history">Stock history</a>
        </nav>
      </div>
      <InventoryVoice onSaved={refresh} />
      <ManualProductEntry onSaved={refresh} />
      <InventoryCatalogue revision={revision} />
    </div>
  );
}
