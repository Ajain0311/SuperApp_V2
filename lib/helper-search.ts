import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { normalizeTextToIndianEnglish } from "@/lib/voice-field";
import type { VoiceOrderProduct } from "@/app/(staff)/helper/voice-preview";

export type CatalogueEntry = { text: string; identifiers: string[]; product: VoiceOrderProduct };
export type CatalogueSyncResult =
  | { status: "ok"; entries: CatalogueEntry[] }
  | { status: "too_large" }
  | { status: "error" };

const normalize = (value: string) => value.normalize("NFKC").toLowerCase().trim();

// Keep only a complete small catalogue in the mounted helper workspace.
export async function syncHelperCatalogue(store: string, signal?: AbortSignal): Promise<CatalogueSyncResult> {
  const client = createSupabaseBrowserClient();
  if (!client) return { status: "error" };
  let query = client.from("products")
    .select("id,name,brand,variant,sku_code,barcode,package_size,package_unit,selling_unit,selling_price,gst_rate,product_aliases(alias),inventory(quantity)")
    .eq("store_id", store).eq("active", true).order("sku_code").limit(201);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error || !data) return { status: "error" };
  if (data.length > 200) return { status: "too_large" };
  const entries = data.map(({ id, barcode, product_aliases, inventory, ...fields }) => {
    const identifiers = [fields.sku_code, barcode, ...product_aliases.map((a) => a.alias)].filter(Boolean).map(normalize);
    const stock = Array.isArray(inventory) ? inventory[0] : inventory;
    return {
      identifiers,
      text: normalize([
        fields.name, fields.brand, fields.variant,
        fields.package_size, fields.package_unit, String(fields.package_size) + fields.package_unit,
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

export function localMatches(entries: CatalogueEntry[], raw: string) {
  const query = normalize(raw);
  if (!query) return [];
  const words = query.split(/\s+/).filter(Boolean);
  const exact = entries.filter((row) => row.identifiers.includes(query));
  return (exact.length ? exact : entries.filter((row) => words.every((word) => row.text.includes(word))))
    .slice(0, 10).map((row) => row.product);
}

const packageUnitWords = new Set(["pc", "pcs", "piece", "pieces", "pack", "packs", "packet", "packets", "box", "boxes", "bottle", "bottles"]);
const looseUnitWords = new Set(["kg", "kilo", "kilos", "kilogram", "kilograms", "g", "gm", "gram", "grams", "l", "litre", "liter", "litres", "liters", "ml"]);
const commandStopWords = new Set([
  "add", "remove", "delete", "please", "give", "want", "need", "of", "the", "a", "an",
  "ke", "ka", "ki", "ko", "aur", "chahiye", "dena", "de", "karo", "hatao", "nikalo",
]);

export function liveInventorySuggestions(entries: CatalogueEntry[], rawSpeech: string) {
  const cleanedTranscript = normalizeTextToIndianEnglish(rawSpeech);
  const tokens = normalize(cleanedTranscript).split(/\s+/).filter(Boolean);

  let requestedQuantity: string | null = null;
  let requestedUnit: "pc" | "kg" | "g" | "l" | "ml" | null = null;
  const queryTerms: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (requestedQuantity === null && /^\d+(?:\.\d{1,3})?$/.test(token) && next && (packageUnitWords.has(next) || looseUnitWords.has(next))) {
      requestedQuantity = token;
      requestedUnit = packageUnitWords.has(next)
        ? "pc"
        : next.startsWith("kg") || next.startsWith("kilo") ? "kg"
          : next.startsWith("ml") ? "ml"
            : next === "l" || next.startsWith("lit") ? "l" : "g";
      i++;
      continue;
    }
    if (packageUnitWords.has(token) || commandStopWords.has(token)) continue;
    // Combine adjacent size + unit ("500 ml" -> "500ml") while also allowing "500" + "ml"
    if (/^\d+(?:\.\d+)?$/.test(token) && next && looseUnitWords.has(next)) {
      const unitShort = next.startsWith("kg") || next.startsWith("kilo") ? "kg"
        : next.startsWith("ml") ? "ml"
          : next === "l" || next.startsWith("lit") ? "l" : "g";
      queryTerms.push(token + unitShort);
      i++;
      continue;
    }
    queryTerms.push(token);
  }

  const query = queryTerms.join(" ").trim();
  const matches = query ? localMatches(entries, query) : [];
  return { cleanedTranscript, query, requestedQuantity, requestedUnit, matches };
}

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
  const outOfStock = available !== null && available <= 0;
  const totalWanted = requested !== null && Number.isFinite(requested) ? inBasket + requested : null;
  const insufficient = available !== null && totalWanted !== null && totalWanted > available;

  return { available, inBasket, requested, outOfStock, insufficient };
}
