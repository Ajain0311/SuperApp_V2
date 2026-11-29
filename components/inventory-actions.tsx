"use client";

import { useRef, useState, type FormEvent } from "react";
import { FieldMic } from "./field-mic";
import { productLabel, submitOperation, type Product } from "@/components/inventory-model";

export type InventoryOperation = "RESTOCK" | "RECONCILE_STOCK" | "UPDATE_PRICE" | "PUT_PRODUCT_ALIAS" | "UPDATE_PRODUCT_IDENTITY";

export const actionLabels: Record<InventoryOperation, string> = {
  RESTOCK: "Add stock",
  RECONCILE_STOCK: "Reconcile stock",
  UPDATE_PRICE: "Update pricing",
  PUT_PRODUCT_ALIAS: "Save alias",
  UPDATE_PRODUCT_IDENTITY: "Edit product details",
};

const prices = [
  ["mrp", "MRP"], ["selling_price", "Selling price"], ["purchase_price", "Purchase price"], ["gst_rate", "GST rate (%)"], ["gst_code", "GST code"],
] as const;
const identities = [["name", "Product name"], ["brand", "Brand"], ["category", "Category"], ["variant", "Variant"], ["barcode", "Barcode"]] as const;

export const fieldStyle = "w-full rounded-md border border-border bg-background px-3 py-2";
export const buttonStyle = "min-h-11 rounded-md border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50";

type Target = Pick<Product, "id" | "name" | "brand" | "variant" | "package_size" | "package_unit" | "selling_unit">
  & Partial<Pick<Product, "quantity" | "mrp" | "selling_price" | "purchase_price" | "gst_rate" | "gst_code" | "category" | "barcode">>;

export function InventoryActions({ product, operation, initial = {}, onSaved }: {
  product: Target;
  operation: InventoryOperation;
  initial?: Partial<Record<"quantity" | "mrp" | "selling_price" | "purchase_price", string>>;
  onSaved: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; text: string }>();
  const retry = useRef<{ key: string; payload: string } | undefined>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const valuesToSave = operation === "UPDATE_PRODUCT_IDENTITY"
      ? { identity: { ...values, barcode: values.barcode || null } }
      : operation === "UPDATE_PRICE"
      ? { prices: Object.fromEntries(Object.entries(values).filter(([, value]) => String(value).trim())) }
      : values;
    setPending(true);
    setStatus(undefined);
    try {
      await submitOperation({ operation, productId: product.id, ...valuesToSave }, retry);
      setStatus({ error: false, text: "Saved successfully." });
      onSaved();
    } catch (error) {
      setStatus({ error: true, text: error instanceof Error ? error.message : "Could not confirm the save. Retry with the same values." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-3 rounded-lg border border-border p-4" onSubmit={(event) => void submit(event)}>
      <div>
        <h3 className="font-semibold">{actionLabels[operation]}</h3>
        <p className="text-sm text-muted-foreground">{productLabel(product)}{product.quantity !== undefined && ` · In stock: ${product.quantity} ${product.selling_unit}`}</p>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-2" disabled={pending}>
        {operation === "UPDATE_PRODUCT_IDENTITY" ? identities.map(([key, label]) => (
          <div key={key} className="flex items-end gap-1"><label className="grid flex-1 gap-1 text-sm">
            {label}
            <input name={key} required={key === "name" || key === "category"} maxLength={200}
              defaultValue={product[key] ?? ""} className={fieldStyle} />
          </label><FieldMic label={label} name={key} /></div>
        )) : operation === "UPDATE_PRICE" ? prices.map(([key, label]) => (
          <div key={key} className="flex items-end gap-1"><label className="grid flex-1 gap-1 text-sm">
            {label}{product[key] != null ? ` (current: ${product[key]})` : ""}
            <input name={key} inputMode={key === "gst_code" ? "text" : "decimal"} className={fieldStyle}
              defaultValue={key === "gst_rate" || key === "gst_code" ? undefined : initial[key]} />
          </label><FieldMic label={label} name={key} kind={key === "gst_code" ? "text" : "number"} /></div>
        )) : operation === "PUT_PRODUCT_ALIAS" ? <>
          <div className="flex items-end gap-1"><label className="grid flex-1 gap-1 text-sm">Alias<input required name="alias" maxLength={200} className={fieldStyle} /></label><FieldMic label="product alias" name="alias" /></div>
          <label className="grid gap-1 text-sm">Language
            <select name="language" defaultValue="hinglish" className={fieldStyle}>
              <option value="hinglish">Hinglish</option><option value="hi">Hindi</option>
              <option value="en">English</option><option value="local">Local</option>
            </select>
          </label>
        </> : (
          <div className="flex items-end gap-1"><label className="grid flex-1 gap-1 text-sm">
            {operation === "RESTOCK" ? "Quantity to add" : "Counted quantity"} ({product.selling_unit})
            <input name="quantity" required inputMode="decimal" defaultValue={initial.quantity} className={fieldStyle} />
          </label><FieldMic label="stock quantity" kind="number" unit={product.selling_unit} name="quantity" /></div>
        )}
      </fieldset>
      <button type="submit" className={`${buttonStyle} bg-primary text-primary-foreground`} disabled={pending}>
        {pending ? "Saving…" : `Confirm ${actionLabels[operation].toLowerCase()}`}
      </button>
      {status && <p role={status.error ? "alert" : "status"} className={status.error ? "text-destructive" : undefined}>{status.text}</p>}
    </form>
  );
}
