"use client";

import { useState } from "react";
import { CatalogueForm } from "./catalogue-form";
import { CatalogueList } from "./catalogue-list";
import type { CatalogueListProduct } from "./catalogue-client";

const tab = "min-h-11 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

export function CatalogueManager() {
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<CatalogueListProduct | null>(null);

  function refresh() {
    setRevision((current) => current + 1);
  }

  function openCreate() {
    setEditing(null);
    setView("form");
  }

  function openEdit(product: CatalogueListProduct) {
    setEditing(product);
    setView("form");
  }

  function backToList(saved = false) {
    if (saved) refresh();
    setEditing(null);
    setView("list");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Products</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Configure the selling catalogue. Prices drive voice billing. No stock quantities.
        </p>
        <div role="group" aria-label="Catalogue sections" className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={tab} aria-pressed={view === "list"} onClick={() => backToList()}>
            Product list
          </button>
          <button type="button" className={tab} aria-pressed={view === "form" && !editing} onClick={openCreate}>
            Add product
          </button>
        </div>
      </div>
      {view === "list" ? (
        <CatalogueList revision={revision} onEdit={openEdit} />
      ) : (
        <CatalogueForm
          key={editing?.id ?? "new"}
          product={editing}
          onSaved={() => backToList(true)}
          onCancel={() => backToList()}
        />
      )}
    </div>
  );
}
