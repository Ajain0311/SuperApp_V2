"use client";
import { FieldMic } from "./field-mic";

import { useEffect, useState, type FormEvent } from "react";
import { actionLabels, buttonStyle, fieldStyle, InventoryActions, type InventoryOperation } from "@/components/inventory-actions";
import { operationError, productLabel, type InventoryData, type Product } from "@/components/inventory-model";
import { Card } from "@/components/ui/card";

const initialFilter = { q: "", category: "", brand: "", lowStock: false, page: 1 };

export function InventoryCatalogue({ revision }: { revision: number }) {
  const [filter, setFilter] = useState(initialFilter);
  const [data, setData] = useState<InventoryData>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [selection, setSelection] = useState<{ product: Product; operation: InventoryOperation }>();

  useEffect(() => {
    const controller = new AbortController();
    const parameters = new URLSearchParams({
      q: filter.q, category: filter.category, brand: filter.brand,
      lowStock: String(filter.lowStock), page: String(filter.page),
    });
    async function load() {
      const response = await fetch(`/api/admin/inventory?${parameters}`, { signal: controller.signal });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(operationError(result.error?.code, "Could not load inventory."));
      setData(result.data);
      setError("");
    }
    void load().catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load inventory.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [filter, refresh, revision]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setLoading(true);
    setFilter({
      q: String(values.get("q") || ""), category: String(values.get("category") || ""), brand: String(values.get("brand") || ""),
      lowStock: values.has("lowStock"), page: 1,
    });
  }

  function goToPage(page: number) {
    setLoading(true);
    setFilter((current) => ({ ...current, page }));
  }

  const selectedProduct = data?.products.find(({ id }) => id === selection?.product.id) ?? selection?.product;
  const productById = new Map(data?.products.map((product) => [product.id, product]));
  return (
    <>
      <Card id="catalogue" className="space-y-4">
        <h2 className="text-xl font-semibold">Product catalogue</h2>
        <form onSubmit={search} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-end gap-1 sm:col-span-2"><label className="grid flex-1 gap-1 text-sm">Search name, brand, variant, SKU or barcode
            <input name="q" type="search" maxLength={200} className={fieldStyle} />
          </label><FieldMic name="q" label="product search" /></div>
          <label className="grid gap-1 text-sm">Category
            <select className={fieldStyle} name="category">
              <option value="">All categories</option>
              {data?.categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Brand
            <select className={fieldStyle} name="brand">
              <option value="">All brands</option>
              {data?.brands.map((brand) => <option key={brand}>{brand}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="lowStock" /> Low stock only</label>
          <button type="submit" className={buttonStyle}>Search</button>
        </form>
        {loading && <p role="status">Loading products…</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {!loading && !error && data && <>
          {data.total === 0 && <p className="text-muted-foreground">No products match your filters.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {data.products.map((product) => (
              <article key={product.id} className="space-y-2 rounded-lg border border-border p-4">
                <h3 className="font-semibold">{productLabel(product)}</h3>
                <p className="break-words text-sm text-muted-foreground">{product.sku_code} · {product.category}{product.barcode && ` · Barcode ${product.barcode}`}</p>
                <p className="text-sm">
                  Stock {product.quantity} {product.selling_unit}
                  {Number(product.quantity) <= 5 && <span className="ml-2 font-semibold text-destructive">Low stock</span>}
                  {!product.active && <span className="ml-2 font-semibold">Inactive</span>}
                </p>
                <p className="text-sm">MRP {product.mrp} · Selling {product.selling_price} · Purchase {product.purchase_price}</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(actionLabels).map(([operation, label]) => (
                    <button key={operation} type="button" className={buttonStyle}
                      onClick={() => setSelection({ product, operation: operation as InventoryOperation })}>{label}</button>
                  ))}
                </div>
                {selectedProduct?.id === product.id && selection && (
                  <InventoryActions key={`${product.id}:${selection.operation}`} product={selectedProduct}
                    operation={selection.operation} onSaved={() => setRefresh((value) => value + 1)} />
                )}
              </article>
            ))}
          </div>
          {(filter.page > 1 || data.hasMore) && (
            <nav className="flex items-center gap-2" aria-label="Catalogue pages">
              <button type="button" className={buttonStyle} disabled={filter.page === 1} onClick={() => goToPage(filter.page - 1)}>Previous</button>
              <span>Page {filter.page}</span>
              <button type="button" className={buttonStyle} disabled={!data.hasMore} onClick={() => goToPage(filter.page + 1)}>Next</button>
            </nav>
          )}
        </>}
      </Card>
      <Card id="stock-history" className="space-y-4">
        <h2 className="text-xl font-semibold">Recent stock movements</h2>
        {data?.movements.length === 0 && <p className="text-muted-foreground">No movements recorded.</p>}
        {data && data.movements.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr>{["Product", "Movement", "Previous", "Change", "Result", "Recorded"].map((title) => <th className="p-2" key={title} scope="col">{title}</th>)}</tr></thead>
              <tbody>
                {data.movements.map((movement) => {
                  const product = productById.get(movement.product_id);
                  return (
                    <tr className="border-t border-border" key={movement.id}>
                      <td className="p-2">{product ? productLabel(product) : movement.product_id}</td>
                      <td className="p-2">{movement.movement_type.replaceAll("_", " ").toLowerCase()}</td>
                      <td className="p-2">{movement.previous_quantity}</td><td className="p-2">{movement.quantity_delta}</td>
                      <td className="p-2">{movement.resulting_quantity}</td><td className="p-2">{new Date(movement.created_at).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
