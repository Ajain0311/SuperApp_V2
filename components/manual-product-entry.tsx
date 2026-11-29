"use client";

import { useRef, useState, type FormEvent } from "react";
import { packageUnit, sellingUnit } from "@/lib/contracts";
import { Card } from "@/components/ui/card";
import { FieldMic } from "./field-mic";
import { submitOperation } from "@/components/inventory-model";

const fields = [
  ["sku_code", "SKU (optional)", false], ["name", "Product name", true], ["brand", "Brand", false],
  ["category", "Category", true], ["variant", "Variant", false], ["barcode", "Barcode", false],
  ["package_size", "Package size", true, "decimal"], ["mrp", "MRP", true, "decimal"],
  ["selling_price", "Selling price", true, "decimal"], ["purchase_price", "Purchase price", true, "decimal"],
  ["gst_rate", "GST rate (%)", false, "decimal"], ["gst_code", "GST code", false],
  ["openingQuantity", "Opening stock", true, "decimal"],
] as const;

const control = "w-full rounded-md border bg-background px-3 py-2";

export function ProductFields({ initial = {} }: { initial?: Record<string, string> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([name, label, required, inputMode]) => (
        <div key={name} className="flex items-end gap-1"><label className="grid min-w-0 flex-1 gap-1 text-sm">
          {label}
          <input name={name} required={required} inputMode={inputMode} maxLength={200}
            defaultValue={initial[name]} className={control} />
        </label><FieldMic name={name} label={label} kind={inputMode === "decimal" ? "number" : "text"} /></div>
      ))}
      <label className="grid gap-1 text-sm">Package unit
        <select required name="package_unit" defaultValue={initial.package_unit ?? ""} className={control}>
          <option value="">Choose a package unit</option>
          {packageUnit.options.map((unit) => <option key={unit}>{unit}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Selling unit
        <select required name="selling_unit" defaultValue={initial.selling_unit ?? ""} className={control}>
          <option value="">Choose a selling unit</option>
          {sellingUnit.options.map((unit) => <option key={unit}>{unit}</option>)}
        </select>
      </label>
    </div>
  );
}

export function readProduct(form: HTMLFormElement) {
  const { openingQuantity, barcode, gst_rate, gst_code, sku_code, ...product } = Object.fromEntries(new FormData(form));
  return {
    product: {
      ...product,
      ...(sku_code && { sku_code }),
      barcode: barcode || null,
      gst_rate: gst_rate || undefined,
      gst_code: gst_code || null,
    },
    openingQuantity,
  };
}

export function ManualProductEntry({ onSaved }: { onSaved?: () => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const lastRequest = useRef<{ payload: string; key: string } | undefined>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setMessage("");
    try {
      const data = await submitOperation({ operation: "REGISTER_PRODUCT", ...readProduct(form) }, lastRequest);
      if (typeof data?.created !== "boolean") throw new Error("Invalid registration result");
      setMessage(data.created ? "Product registered." : "This product already exists. Stock was not changed.");
      form.reset();
      onSaved?.();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not confirm the save. Submit the same details to retry safely.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="space-y-4" aria-labelledby="manual-product-title">
      <h2 className="text-lg font-semibold" id="manual-product-title">Register a product manually</h2>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={pending}>
          <ProductFields initial={{ openingQuantity: "0", package_unit: "pc", selling_unit: "pc" }} />
        </fieldset>
        <button type="submit" disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">
          {pending ? "Saving…" : "Register product"}
        </button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </form>
    </Card>
  );
}
