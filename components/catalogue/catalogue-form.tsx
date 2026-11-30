"use client";

import { useRef, useState, type FormEvent } from "react";
import { Card } from "@/components/ui/card";
import { FieldMic } from "@/components/field-mic";
import {
  upsertCatalogueProduct,
  type CatalogueAlias,
  type CatalogueListProduct,
} from "./catalogue-client";
import { aliasLanguages, catalogueSellingUnits, type CatalogueSellingUnit } from "./units";

const control = "min-h-11 w-full rounded-lg border bg-background px-3 py-2";
const primary = "inline-flex min-h-12 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";

type AliasRow = { alias: string; language: CatalogueAlias["language"] };

function emptyAliases(): AliasRow[] {
  return [{ alias: "", language: "en" }];
}

function fromProduct(product?: CatalogueListProduct | null): {
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  variant: string;
  selling_price: string;
  selling_unit: CatalogueSellingUnit | "";
  active: boolean;
} {
  const unit = product?.selling_unit;
  const selling_unit = catalogueSellingUnits.includes(unit as CatalogueSellingUnit)
    ? (unit as CatalogueSellingUnit)
    : "";
  return {
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "",
    subcategory: product?.subcategory ?? "",
    variant: product?.variant ?? "",
    selling_price: product ? String(product.selling_price) : "",
    selling_unit,
    active: product?.active ?? true,
  };
}

export function CatalogueForm({
  product,
  onSaved,
  onCancel,
}: {
  product?: CatalogueListProduct | null;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const editing = Boolean(product?.id);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [values, setValues] = useState(() => fromProduct(product));
  const [aliases, setAliases] = useState<AliasRow[]>(emptyAliases());
  const retry = useRef<{ payload: string; key: string } | undefined>(undefined);

  function setField<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    try {
      if (!values.selling_unit) throw new Error("Choose a selling unit.");
      if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(values.selling_price.trim()) || !(Number(values.selling_price) > 0)) {
        throw new Error("Enter a valid selling price.");
      }
      const cleanedAliases = aliases
        .map((row) => ({ alias: row.alias.trim(), language: row.language }))
        .filter((row) => row.alias.length > 0);
      await upsertCatalogueProduct({
        name: values.name,
        brand: values.brand,
        category: values.category,
        subcategory: values.subcategory,
        variant: values.variant,
        selling_price: values.selling_price.trim(),
        selling_unit: values.selling_unit,
        package_size: product ? String(product.package_size) : undefined,
        package_unit: product?.package_unit,
        aliases: cleanedAliases,
        active: values.active,
      }, retry, product?.id);
      setMessage(editing ? "Product saved." : "Product added to the catalogue.");
      if (!editing) {
        setValues(fromProduct(null));
        setAliases(emptyAliases());
        (event.target as HTMLFormElement).reset();
      }
      onSaved?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the product.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="space-y-4" aria-labelledby="catalogue-form-title">
      <h2 className="text-lg font-semibold" id="catalogue-form-title">
        {editing ? "Edit product" : "Add product"}
      </h2>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-end gap-1">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">Category
              <input className={control} required maxLength={200} value={values.category}
                onChange={(event) => setField("category", event.target.value)} name="category" />
            </label>
            <FieldMic label="category" onFill={(value) => setField("category", value)} />
          </div>
          <div className="flex items-end gap-1">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">Subcategory (optional)
              <input className={control} maxLength={200} value={values.subcategory}
                onChange={(event) => setField("subcategory", event.target.value)} name="subcategory" />
            </label>
            <FieldMic label="subcategory" onFill={(value) => setField("subcategory", value)} />
          </div>
          <div className="flex items-end gap-1 sm:col-span-2">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">Product name
              <input className={control} required maxLength={200} value={values.name}
                onChange={(event) => setField("name", event.target.value)} name="name" />
            </label>
            <FieldMic label="product name" onFill={(value) => setField("name", value)} />
          </div>
          <div className="flex items-end gap-1">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">Brand (optional)
              <input className={control} maxLength={200} value={values.brand}
                onChange={(event) => setField("brand", event.target.value)} name="brand" />
            </label>
            <FieldMic label="brand" onFill={(value) => setField("brand", value)} />
          </div>
          <div className="flex items-end gap-1">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">Variant / description
              <input className={control} maxLength={200} value={values.variant}
                onChange={(event) => setField("variant", event.target.value)} name="variant" />
            </label>
            <FieldMic label="variant" onFill={(value) => setField("variant", value)} />
          </div>
          <div className="flex items-end gap-1">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">Selling price (₹)
              <input className={control} required inputMode="decimal" maxLength={16} value={values.selling_price}
                onChange={(event) => setField("selling_price", event.target.value)} name="selling_price" />
            </label>
            <FieldMic label="selling price" kind="number" onFill={(value) => setField("selling_price", value)} />
          </div>
          <label className="grid gap-1 text-sm">Selling unit
            <select className={control} required value={values.selling_unit} name="selling_unit"
              onChange={(event) => setField("selling_unit", event.target.value as CatalogueSellingUnit | "")}>
              <option value="">Choose unit</option>
              {catalogueSellingUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={values.active}
              onChange={(event) => setField("active", event.target.checked)} />
            Active in catalogue
          </label>
        </fieldset>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Voice aliases (optional)</h3>
          {aliases.map((row, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_8rem_auto]">
              <input className={control} maxLength={200} placeholder="Alias spoken by staff"
                value={row.alias} disabled={pending}
                onChange={(event) => setAliases((current) => current.map((item, i) =>
                  i === index ? { ...item, alias: event.target.value } : item))} />
              <select className={control} value={row.language} disabled={pending}
                onChange={(event) => setAliases((current) => current.map((item, i) =>
                  i === index ? { ...item, language: event.target.value as AliasRow["language"] } : item))}>
                {aliasLanguages.map((language) => <option key={language} value={language}>{language}</option>)}
              </select>
              <button type="button" className={secondary} disabled={pending || aliases.length === 1}
                onClick={() => setAliases((current) => current.filter((_, i) => i !== index))}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className={secondary} disabled={pending || aliases.length >= 10}
            onClick={() => setAliases((current) => [...current, { alias: "", language: "en" }])}>
            Add alias
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={primary} disabled={pending}>
            {pending ? "Saving…" : editing ? "Save changes" : "Save product"}
          </button>
          {onCancel && (
            <button type="button" className={secondary} disabled={pending} onClick={onCancel}>Cancel</button>
          )}
        </div>
        {message && <p role="status" className="text-sm">{message}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </Card>
  );
}
