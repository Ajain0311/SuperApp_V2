import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  catalogueIdentifiers,
  catalogueSearchBlob,
  rankByBestFuzzyMatch,
  rankSimilarFuzzyMatches,
  scoreCatalogueProduct,
} from "@/lib/catalogue-match";
import { normalizeTextToIndianEnglish } from "@/lib/voice-field";
import {
  extractPriceIdentity,
  normalizeQuantityToSellingUnit,
  parseSpokenQuantity,
  stripQuantityAndPriceIdentity,
  type VoiceQuantityUnit,
} from "@/lib/voice-quantity";
import type { VoiceOrderProduct } from "@/app/(staff)/helper/voice-preview";

export type CatalogueEntry = { text: string; identifiers: string[]; product: VoiceOrderProduct };
export type CatalogueSyncResult =
  | { status: "ok"; entries: CatalogueEntry[] }
  | { status: "too_large" }
  | { status: "error" };

const normalize = (value: string) => value.normalize("NFKC").toLowerCase().trim();

/** Soft client catalogue cap for progressive voice match (server search remains fallback). */
const CATALOGUE_CACHE_LIMIT = 1000;

/** Fuzzy score for a catalogue entry — all products use the same scorer. */
export function catalogueMatchScore(
  entry: CatalogueEntry,
  rawQuery: string,
  priceIdentity?: string | null,
): number {
  return scoreCatalogueProduct(entry.product, rawQuery, priceIdentity, {
    text: entry.text,
    identifiers: entry.identifiers,
  });
}

// Keep only a complete catalogue in the mounted helper workspace for progressive voice match.
export async function syncHelperCatalogue(store: string, signal?: AbortSignal): Promise<CatalogueSyncResult> {
  const client = createSupabaseBrowserClient();
  if (!client) return { status: "error" };
  // inventory(quantity) kept for backward compat; matching must work when quantity is 0/null.
  // Do not select subcategory until that column exists in hosted schema.
  let query = client.from("products")
    .select("id,name,brand,variant,sku_code,barcode,package_size,package_unit,selling_unit,selling_price,gst_rate,product_aliases(alias),inventory(quantity)")
    .eq("store_id", store).eq("active", true).order("sku_code").limit(CATALOGUE_CACHE_LIMIT + 1);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error || !data) return { status: "error" };
  if (data.length > CATALOGUE_CACHE_LIMIT) return { status: "too_large" };
  const entries = data.map(({ id, barcode, product_aliases, inventory, ...fields }) => {
    const aliases = product_aliases.map((alias) => alias.alias);
    const matchable = { ...fields, barcode, aliases };
    const identifiers = catalogueIdentifiers(matchable);
    const stock = Array.isArray(inventory) ? inventory[0] : inventory;
    return {
      identifiers,
      text: catalogueSearchBlob(matchable, identifiers),
      product: {
        ...fields,
        product_id: id,
        quantity_on_hand: stock?.quantity ?? null,
      } as VoiceOrderProduct,
    };
  });
  return { status: "ok", entries };
}

export async function loadHelperCatalogue(store: string, signal?: AbortSignal): Promise<CatalogueEntry[] | null> {
  const synced = await syncHelperCatalogue(store, signal);
  return synced.status === "ok" ? synced.entries : null;
}

/**
 * Similar catalogue matches for search + live voice pick lists (best first).
 * Auto-select still uses unique top score via rankByBestFuzzyMatch elsewhere.
 */
export function localMatches(entries: CatalogueEntry[], raw: string, priceIdentity?: string | null) {
  const query = normalize(raw);
  if (!query && !priceIdentity) return [];
  return rankSimilarFuzzyMatches(entries, query, {
    priceIdentity,
    getProduct: (entry) => entry.product,
    getText: (entry) => entry.text,
    getIdentifiers: (entry) => entry.identifiers,
    limit: 10,
  }).map((row) => row.item.product);
}

/** Unique top-score match(es) only — for auto-commit when speech is unambiguous. */
export function localBestMatches(entries: CatalogueEntry[], raw: string, priceIdentity?: string | null) {
  const query = normalize(raw);
  if (!query && !priceIdentity) return [];
  return rankByBestFuzzyMatch(entries, query, {
    priceIdentity,
    getProduct: (entry) => entry.product,
    getText: (entry) => entry.text,
    getIdentifiers: (entry) => entry.identifiers,
    limit: 10,
  }).map((row) => row.item.product);
}

const packageUnitWords = new Set([
  "pc", "pcs", "piece", "pieces", "pack", "packs",
  "packet", "packets", "pouch", "pouches", "box", "boxes", "bottle", "bottles",
]);
const looseUnitWords = new Set([
  "kg", "kilo", "kilos", "kilogram", "kilograms",
  "g", "gm", "gram", "grams",
  "l", "litre", "liter", "litres", "liters", "ml",
]);
/** Bare single-letter units are also brand tokens (Parle-G). Only drop them after a quantity. */
const ambiguousUnitTokens = new Set(["g", "l"]);
const commandStopWords = new Set([
  "add", "remove", "delete", "please", "give", "want", "need", "of", "the", "a", "an",
  "ke", "ka", "ki", "ko", "aur", "chahiye", "dena", "de", "karo", "hatao", "nikalo",
  "wala", "wale", "wali", "vale", "vala",
  "mujhe", "mujhko", "hame", "hume", "humein", "hamko", "yeh", "ye", "woh", "wo",
  "le", "lo", "doon", "dijiye", "dedo", "dena", "pack", "karna", "kar",
  "rs", "rupees", "rupaye", "rupay",
]);

function toRequestedUnit(unit: VoiceQuantityUnit): "pc" | "kg" | "g" | "l" | "ml" | "pouch" | "packet" {
  if (unit === "pouch" || unit === "packet") return unit;
  if (unit === "pc") return "pc";
  return unit;
}

/** Progressive catalogue suggestions from interim/final speech. Stock is not a match gate. */
export function liveCatalogueSuggestions(entries: CatalogueEntry[], rawSpeech: string) {
  const cleanedTranscript = normalizeTextToIndianEnglish(rawSpeech);
  const priceIdentity = extractPriceIdentity(cleanedTranscript);
  const spokenQty = parseSpokenQuantity(cleanedTranscript);

  let requestedQuantity: string | null = spokenQty?.quantity ?? null;
  let requestedUnit: "pc" | "kg" | "g" | "l" | "ml" | "pouch" | "packet" | null =
    spokenQty ? toRequestedUnit(spokenQty.unit) : null;

  const stripped = stripQuantityAndPriceIdentity(cleanedTranscript);
  const tokens = normalize(stripped).split(/\s+/).filter(Boolean);
  const queryTerms: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (requestedQuantity === null && /^\d+(?:\.\d{1,3})?$/.test(token) && next && (packageUnitWords.has(next) || looseUnitWords.has(next))) {
      requestedQuantity = token;
      requestedUnit = packageUnitWords.has(next)
        ? (next.startsWith("pouch") ? "pouch" : next.startsWith("packet") ? "packet" : "pc")
        : next.startsWith("kg") || next.startsWith("kilo") ? "kg"
          : next.startsWith("ml") ? "ml"
            : next === "l" || next.startsWith("lit") ? "l" : "g";
      i++;
      continue;
    }
    // Keep bare "g"/"l" for brands like Parle-G; multi-letter units stay noise after qty strip.
    if (
      commandStopWords.has(token) ||
      packageUnitWords.has(token) ||
      (looseUnitWords.has(token) && !ambiguousUnitTokens.has(token))
    ) continue;
    if (/^\d+(?:\.\d+)?$/.test(token) && next && looseUnitWords.has(next)) {
      const unitShort = next.startsWith("kg") || next.startsWith("kilo") ? "kg"
        : next.startsWith("ml") ? "ml"
          : next === "l" || next.startsWith("lit") ? "l" : "g";
      queryTerms.push(token + unitShort);
      i++;
      continue;
    }
    // Bare numbers often are price-identity residue; skip unless part of size token above.
    if (/^\d+(?:\.\d+)?$/.test(token)) continue;
    queryTerms.push(token);
  }

  const query = queryTerms.join(" ").trim();
  const matches = query || priceIdentity ? localMatches(entries, query, priceIdentity) : [];

  // When a selling unit is known, prefer converting spoken qty into that unit for the top match.
  if (requestedQuantity && requestedUnit && matches[0]) {
    const converted = normalizeQuantityToSellingUnit(requestedQuantity, requestedUnit, matches[0].selling_unit);
    if (converted) requestedQuantity = converted;
  }

  return { cleanedTranscript, query, requestedQuantity, requestedUnit, priceIdentity, matches };
}

/** @deprecated Prefer liveCatalogueSuggestions; kept for existing imports. */
export function liveInventorySuggestions(entries: CatalogueEntry[], rawSpeech: string) {
  return liveCatalogueSuggestions(entries, rawSpeech);
}

/**
 * Stock assessment kept for backward compatibility.
 * Stock-free billing: never gate on quantity_on_hand (null/0/positive).
 */
export function assessStock(
  product: Pick<VoiceOrderProduct, "quantity_on_hand" | "selling_unit">,
  requestedQuantity: string | number | null | undefined,
  basketQuantity: string | number = 0,
) {
  const available = product.quantity_on_hand == null ? null : Number(product.quantity_on_hand);
  const inBasket = Number(basketQuantity) || 0;
  const requested = requestedQuantity !== null && requestedQuantity !== undefined && requestedQuantity !== ""
    ? Number(requestedQuantity)
    : null;
  return { available, inBasket, requested, outOfStock: false, insufficient: false };
}

/** Catalogue-only assessment alias — never blocks on stock. */
export function assessCatalogue(
  product: Pick<VoiceOrderProduct, "quantity_on_hand" | "selling_unit">,
  requestedQuantity: string | number | null | undefined,
  basketQuantity: string | number = 0,
) {
  return assessStock(product, requestedQuantity, basketQuantity);
}
