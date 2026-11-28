"use client";

import { useRef, useState, type FormEvent } from "react";
import { mutation, packageUnit, sellingUnit } from "@/lib/contracts";
import { Card } from "@/components/ui/card";

const fields = [
  ["sku_code", "SKU", true], ["name", "Product name", true], ["brand", "Brand", false],
  ["category", "Category", true], ["variant", "Variant", false], ["barcode", "Barcode", false],
  ["package_size", "Package size", true, "decimal"], ["mrp", "MRP", true, "decimal"],
  ["selling_price", "Selling price", true, "decimal"], ["purchase_price", "Purchase price", true, "decimal"],
  ["gst_rate", "GST rate (%)", false, "decimal"], ["openingQuantity", "Opening stock", true, "decimal"],
] as const;

const control = "w-full rounded-md border bg-background px-3 py-2";

export function ManualProductEntry() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const lastRequest = useRef<{ payload: string; key: string } | undefined>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const { openingQuantity, barcode, gst_rate, ...product } = Object.fromEntries(values);
    const input = {
      operation: "REGISTER_PRODUCT",
      product: { ...product, barcode: barcode || null, gst_rate: gst_rate || undefined },
      openingQuantity,
    };
    const payload = JSON.stringify(input);
    const key = lastRequest.current?.payload === payload ? lastRequest.current.key : crypto.randomUUID();
    const parsed = mutation.safeParse({ ...input, key });
    if (!parsed.success) {
      setMessage("Check the required fields, package size, prices and opening quantity.");
      return;
    }
    lastRequest.current = { payload, key };
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!response.ok) {
        setMessage(response.status === 409 ? "This SKU or barcode conflicts with an existing product."
          : response.status === 400 ? "Check the prices and units. Piece stock must be a whole number."
            : "Could not save the product. Check your session or try again.");
        return;
      }
      const { data } = await response.json();
      if (typeof data?.created !== "boolean") throw new Error("Invalid registration result");
      setMessage(data.created ? "Product registered." : "This product already exists. Stock was not changed.");
      lastRequest.current = undefined;
      form.reset();
    } catch {
      setMessage("Could not confirm the save. Submit the same details to retry safely.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="space-y-4" aria-labelledby="manual-product-title">
      <h2 className="text-lg font-semibold" id="manual-product-title">Register a product manually</h2>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([name, label, required, inputMode]) => (
            <label key={name} className="grid gap-1 text-sm">
              {label}
              <input name={name} required={required} inputMode={inputMode} maxLength={200}
                defaultValue={name === "openingQuantity" ? "0" : undefined} className={control} />
            </label>
          ))}
          <label className="grid gap-1 text-sm">Package unit
            <select name="package_unit" defaultValue="pc" className={control}>
              {packageUnit.options.map((unit) => <option key={unit}>{unit}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Selling unit
            <select name="selling_unit" defaultValue="pc" className={control}>
              {sellingUnit.options.map((unit) => <option key={unit}>{unit}</option>)}
            </select>
          </label>
        </fieldset>
        <button type="submit" disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">
          {pending ? "Saving…" : "Register product"}
        </button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </form>
    </Card>
  );
}
