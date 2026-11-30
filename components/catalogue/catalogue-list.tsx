"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Card } from "@/components/ui/card";
import { FieldMic } from "@/components/field-mic";
import { formatInr } from "@/lib/billing-money";
import {
  loadCataloguePage,
  upsertCatalogueProduct,
  type CatalogueListProduct,
} from "./catalogue-client";
import { catalogueSellingUnits, type CatalogueSellingUnit } from "./units";

const control = "min-h-11 w-full rounded-lg border bg-background px-3 py-2";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50";

function label(product: CatalogueListProduct) {
  return [product.name, product.brand, product.variant].filter(Boolean).join(" · ");
}

export function CatalogueList({
  revision,
  onEdit,
}: {
  revision: number;
  onEdit: (product: CatalogueListProduct) => void;
}) {
  return <CatalogueListBody key={revision} onEdit={onEdit} />;
}

function CatalogueListBody({
  onEdit,
}: {
  onEdit: (product: CatalogueListProduct) => void;
}) {
  const [query, setQuery] = useState({ q: "", category: "", brand: "", page: 1 });
  const [data, setData] = useState<{
    products: CatalogueListProduct[];
    categories: string[];
    brands: string[];
    total: number;
    hasMore: boolean;
  }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void loadCataloguePage({ ...query, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError("");
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load the catalogue.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [query]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setQuery({
      q: String(form.get("q") || ""),
      category: String(form.get("category") || ""),
      brand: String(form.get("brand") || ""),
      page: 1,
    });
  }

  async function deactivate(product: CatalogueListProduct) {
    if (!window.confirm(`Deactivate ${label(product)}? It will leave active voice billing matches.`)) return;
    const unit = catalogueSellingUnits.includes(product.selling_unit as CatalogueSellingUnit)
      ? (product.selling_unit as CatalogueSellingUnit)
      : "pc";
    setBusyId(product.id);
    setStatus("");
    try {
      await upsertCatalogueProduct({
        name: product.name,
        brand: product.brand,
        category: product.category,
        subcategory: product.subcategory ?? "",
        variant: product.variant,
        selling_price: String(product.selling_price),
        selling_unit: unit,
        package_size: String(product.package_size),
        package_unit: product.package_unit,
        active: false,
      }, { current: undefined });
      setStatus(`${label(product)} deactivated.`);
      setLoading(true);
      setQuery((current) => ({ ...current }));
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : "Could not deactivate the product.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="text-xl font-semibold">Products</h2>
      <form onSubmit={search} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-end gap-1 sm:col-span-2">
          <label className="grid min-w-0 flex-1 gap-1 text-sm">Search name, brand, variant or SKU
            <input name="q" type="search" maxLength={200} className={control} defaultValue={query.q} />
          </label>
          <FieldMic name="q" label="product search" />
        </div>
        <label className="grid gap-1 text-sm">Category
          <select className={control} name="category" defaultValue={query.category}>
            <option value="">All categories</option>
            {data?.categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Brand
          <select className={control} name="brand" defaultValue={query.brand}>
            <option value="">All brands</option>
            {data?.brands.map((brand) => <option key={brand}>{brand}</option>)}
          </select>
        </label>
        <button type="submit" className={primary}>Search</button>
      </form>
      {loading && <p role="status" className="text-sm">Loading products…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {status && <p role="status" className="text-sm">{status}</p>}
      {!loading && !error && data && (
        <>
          {data.total === 0 && <p className="text-sm text-muted-foreground">No products match your filters.</p>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.products.map((product) => (
              <li key={product.id} className="space-y-2 rounded-lg border border-border p-4">
                <h3 className="font-semibold">{label(product)}</h3>
                <p className="break-words text-sm text-muted-foreground">
                  {product.sku_code} · {product.category}
                  {product.subcategory ? ` / ${product.subcategory}` : ""}
                  {!product.active && <span className="ml-2 font-semibold text-amber-900">Inactive</span>}
                </p>
                <p className="text-sm font-medium">
                  {formatInr(product.selling_price)} / {product.selling_unit}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button} onClick={() => onEdit(product)}>Edit</button>
                  {product.active && (
                    <button type="button" className={button} disabled={busyId === product.id}
                      onClick={() => void deactivate(product)}>
                      {busyId === product.id ? "Deactivating…" : "Deactivate"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{data.total} products</p>
            <div className="flex gap-2">
              <button type="button" className={button} disabled={query.page <= 1}
                onClick={() => { setLoading(true); setQuery((current) => ({ ...current, page: current.page - 1 })); }}>Previous</button>
              <button type="button" className={button} disabled={!data.hasMore}
                onClick={() => { setLoading(true); setQuery((current) => ({ ...current, page: current.page + 1 })); }}>Next</button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
