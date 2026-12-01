import { orderRequest } from "@/lib/billing-client";
import { rankSimilarFuzzyMatches } from "@/lib/catalogue-match";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Candidate } from "@/components/inventory-model";
import type { VoiceOrderProduct } from "./voice-preview";

const allowedUnits = new Set(["pc", "kg", "l", "pouch", "packet"]);

function database() {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error("The store connection is unavailable.");
  return client;
}

async function readProducts(storeId: string, ids: string[]) {
  if (!ids.length) return new Map<string, VoiceOrderProduct>();
  const client = database();
  const { data, error } = await client.from("products")
    .select("id, sku_code, name, brand, variant, package_size, package_unit, selling_unit, selling_price, gst_rate")
    .eq("store_id", storeId).eq("active", true).in("id", ids);
  if (error) throw new Error("Could not load current catalogue details.");
  const result = new Map<string, VoiceOrderProduct>();
  for (const { id, ...product } of data) {
    if (!allowedUnits.has(product.selling_unit)) continue;
    result.set(id, {
      ...product,
      selling_unit: product.selling_unit as VoiceOrderProduct["selling_unit"],
      product_id: id,
      quantity_on_hand: null,
    });
  }
  return result;
}

export async function findProducts(storeId: string, query: string) {
  const matches = await orderRequest<Candidate[]>({ query });
  const catalogue = await readProducts(storeId, matches.map((candidate) => candidate.product_id));
  const products = matches.flatMap((candidate) => {
    const product = catalogue.get(candidate.product_id);
    return product ? [product] : [];
  });
  // Server RPC is a candidate source; show similar fuzzy hits so workers can pick easily.
  const ranked = rankSimilarFuzzyMatches(products, query, {
    getProduct: (product) => product,
    limit: 10,
  });
  return ranked.length ? ranked.map((row) => row.item) : products;
}

export async function readStoreTaxSetting(storeId: string) {
  const { data } = await database().from("stores").select("prices_include_tax").eq("id", storeId).single();
  return data?.prices_include_tax ?? null;
}
