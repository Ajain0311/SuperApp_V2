"use client";

import { broadcastStoreCatalogueChange } from "@/lib/billing-client";
import { operationError } from "@/components/inventory-model";
import type { AliasLanguage, CatalogueSellingUnit } from "./units";
import { packageDefaults } from "./units";

export type CatalogueAlias = { alias: string; language: AliasLanguage };

export type CatalogueProductInput = {
  name: string;
  brand?: string;
  category: string;
  subcategory?: string;
  variant?: string;
  selling_price: string;
  selling_unit: CatalogueSellingUnit;
  package_size?: string;
  package_unit?: string;
  aliases?: CatalogueAlias[];
  active?: boolean;
};

export type CatalogueListProduct = {
  id: string;
  sku_code: string;
  name: string;
  brand: string;
  category: string;
  subcategory?: string | null;
  variant: string;
  package_size: string | number;
  package_unit: string;
  selling_unit: string;
  selling_price: string | number;
  active: boolean;
};

type RetryRef = { current: { payload: string; key: string } | undefined };

export async function upsertCatalogueProduct(
  input: CatalogueProductInput,
  retry: RetryRef,
  productId?: string,
) {
  const pkg = packageDefaults(input.selling_unit);
  const product = {
    name: input.name.trim(),
    brand: (input.brand ?? "").trim(),
    category: input.category.trim(),
    subcategory: (input.subcategory ?? "").trim() || undefined,
    variant: (input.variant ?? "").trim(),
    selling_price: input.selling_price.trim(),
    selling_unit: input.selling_unit,
    package_size: input.package_size?.trim() || pkg.package_size,
    package_unit: input.package_unit?.trim() || pkg.package_unit,
    aliases: input.aliases?.length ? input.aliases : undefined,
    active: input.active ?? true,
  };
  const body = {
    operation: "UPSERT_CATALOGUE_PRODUCT" as const,
    product,
    ...(productId ? { productId } : {}),
  };
  const payload = JSON.stringify(body);
  const key = retry.current?.payload === payload ? retry.current.key : crypto.randomUUID();
  retry.current = { payload, key };
  const response = await fetch("/api/operations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, key }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status < 500) retry.current = undefined;
    throw new Error(operationError(result?.error?.code, response.status === 409
      ? "This product conflicts with an existing catalogue row."
      : "Could not save the product. Submit the same details to retry safely."));
  }
  retry.current = undefined;
  void broadcastStoreCatalogueChange();
  return result?.data as { product_id?: string; created?: boolean } | undefined;
}

export async function loadCataloguePage(params: {
  q?: string;
  category?: string;
  brand?: string;
  page?: number;
  signal?: AbortSignal;
}) {
  const search = new URLSearchParams({
    q: params.q ?? "",
    category: params.category ?? "",
    brand: params.brand ?? "",
    lowStock: "false",
    page: String(params.page ?? 1),
  });
  const response = await fetch(`/api/admin/inventory?${search}`, { signal: params.signal });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(operationError(result?.error?.code, "Could not load the catalogue."));
  }
  return result.data as {
    products: CatalogueListProduct[];
    categories: string[];
    brands: string[];
    total: number;
    hasMore: boolean;
  };
}
