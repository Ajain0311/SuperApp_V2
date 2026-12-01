import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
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
const compact = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, "");

/** Soft client catalogue cap for progressive voice match (server search remains fallback). */
const CATALOGUE_CACHE_LIMIT = 1000;

function priceMatchTokens(sellingPrice: string | number | null | undefined): string[] {
  if (sellingPrice == null || sellingPrice === "") return [];
  const raw = String(sellingPrice).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return [];
  const asNumber = Number(raw);
  const whole = Number.isInteger(asNumber) ? String(asNumber) : raw.replace(/\.?0+$/, "");
  return [raw, whole, `₹${whole}`, `${whole}rs`, `${whole}rupees`].map(normalize);
}

function tokensOf(value: string) {
  return normalize(value).split(/\s+/).filter(Boolean);
}

/** Fuzzy score: higher is better. Exact alias/name beats partial brand noise. */
export function catalogueMatchScore(
  entry: CatalogueEntry,
  rawQuery: string,
  priceIdentity?: string | null,
): number {
  const query = normalize(rawQuery);
  const qCompact = compact(query);
  if (!query && !priceIdentity) return 0;

  const name = normalize(String(entry.product.name ?? ""));
  const brand = normalize(String(entry.product.brand ?? ""));
  const variant = normalize(String(entry.product.variant ?? ""));
  const nameCompact = compact(name);
  const brandCompact = compact(brand);
  const textCompact = compact(entry.text);
  const idCompacts = entry.identifiers.map(compact).filter(Boolean);
  const words = query ? tokensOf(query) : [];

  let score = 0;

  if (query) {
    if (entry.identifiers.includes(query) || idCompacts.includes(qCompact)) score += 10_000;
    if (name === query || nameCompact === qCompact) score += 8_000;
    else if (name.startsWith(query) || nameCompact.startsWith(qCompact)) score += 6_000;
    else if (name.includes(query) || nameCompact.includes(qCompact) || qCompact.includes(nameCompact)) {
      score += 4_500 + Math.min(500, nameCompact.length);
    }

    if (brand && (brand === query || brandCompact === qCompact || brand.includes(query) || query.includes(brand))) {
      score += 1_200;
    }
    if (variant && (variant.includes(query) || query.includes(variant))) score += 400;

    if (qCompact && textCompact.includes(qCompact)) score += 2_000;

    let hitWords = 0;
    for (const word of words) {
      const wCompact = compact(word);
      if (!wCompact) continue;
      if (
        entry.identifiers.some((id) => id === word || compact(id) === wCompact) ||
        name === word || nameCompact === wCompact ||
        tokensOf(name).includes(word) ||
        nameCompact.includes(wCompact)
      ) {
        hitWords += 1;
        score += 900;
      } else if (brandCompact.includes(wCompact) || tokensOf(brand).includes(word)) {
        hitWords += 1;
        score += 700;
      } else if (entry.text.includes(word) || textCompact.includes(wCompact)) {
        hitWords += 1;
        score += 300;
      }
    }
    if (words.length) {
      score += Math.round((hitWords / words.length) * 1_500);
    }
  }

  if (priceIdentity) {
    const price = normalize(priceIdentity);
    const tokens = priceMatchTokens(entry.product.selling_price);
    if (tokens.includes(price) || tokens.includes(normalize(String(Number(price))))) {
      score += 3_000;
    } else {
      // Spoken "70 wala" must not keep ₹80 variants in the top set.
      return 0;
    }
  }

  // Drop noise when neither text nor price identity connected.
  if (score < 300) return 0;
  return score;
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
    const identifiers = [fields.sku_code, barcode, ...product_aliases.map((a) => a.alias)].filter(Boolean).map(normalize);
    const stock = Array.isArray(inventory) ? inventory[0] : inventory;
    const priceTokens = priceMatchTokens(fields.selling_price);
    return {
      identifiers,
      text: normalize([
        fields.name, fields.brand, fields.variant,
        fields.package_size, fields.package_unit, String(fields.package_size) + fields.package_unit,
        fields.selling_unit, fields.selling_price, ...priceTokens,
        ...identifiers,
      ].join(" ")),
      product: { ...fields, product_id: id, quantity_on_hand: stock?.quantity ?? null },
    };
  });
  return { status: "ok", entries };
}

export async function loadHelperCatalogue(store: string, signal?: AbortSignal): Promise<CatalogueEntry[] | null> {
  const synced = await syncHelperCatalogue(store, signal);
  return synced.status === "ok" ? synced.entries : null;
}

/**
 * Fuzzy catalogue match: rank by score and return best matches first.
 * Spoken "good day" / "goodday" should surface Britannia Good Day ahead of weak partials.
 * Equal top scores stay together so the UI can ask the worker to choose.
 */
export function localMatches(entries: CatalogueEntry[], raw: string, priceIdentity?: string | null) {
  const query = normalize(raw);
  if (!query && !priceIdentity) return [];

  const scored = entries
    .map((row) => ({ row, score: catalogueMatchScore(row, query, priceIdentity) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const nameA = String(a.row.product.name ?? "");
      const nameB = String(b.row.product.name ?? "");
      return nameA.localeCompare(nameB);
    });

  if (!scored.length) return [];

  const best = scored[0].score;
  // Keep only true near-ties for disambiguation (e.g. two Good Day packs).
  // Clear winners like "Amul Taaza" must beat "Amul Gold" alone.
  const strong = scored.filter((row) => row.score >= best * 0.9 || row.score >= best - 350);
  return strong.slice(0, 10).map((row) => row.row.product);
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
const commandStopWords = new Set([
  "add", "remove", "delete", "please", "give", "want", "need", "of", "the", "a", "an",
  "ke", "ka", "ki", "ko", "aur", "chahiye", "dena", "de", "karo", "hatao", "nikalo",
  "wala", "wale", "wali", "vale", "vala",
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
    if (packageUnitWords.has(token) || looseUnitWords.has(token) || commandStopWords.has(token)) continue;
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
