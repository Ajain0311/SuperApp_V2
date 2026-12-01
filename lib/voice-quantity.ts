/** Colloquial quantity + price-identity parsing for stock-free voice billing. */

export type VoiceQuantityUnit = "g" | "kg" | "ml" | "l" | "pc" | "pouch" | "packet";

export type ParsedSpokenQuantity = {
  quantity: string;
  unit: VoiceQuantityUnit;
};

const numberWords: Record<string, string> = {
  ek: "1", one: "1",
  do: "2", two: "2",
  teen: "3", three: "3",
  char: "4", chaar: "4", four: "4",
  paanch: "5", panch: "5", five: "5",
  chhe: "6", chhah: "6", six: "6",
  saat: "7", seven: "7",
  aath: "8", eight: "8",
  nau: "9", nine: "9",
  das: "10", ten: "10",
  gyarah: "11", eleven: "11",
  barah: "12", twelve: "12",
  pandrah: "15", fifteen: "15",
  bees: "20", twenty: "20",
  pachchis: "25", pachchees: "25",
  tees: "30", thirty: "30",
  chalis: "40", chaalis: "40", forty: "40",
  pachas: "50", pachaas: "50", fifty: "50",
  saath: "60", sixty: "60",
  sattar: "70", seventy: "70",
  assi: "80", eighty: "80",
  nabbe: "90", ninety: "90",
  sau: "100", hundred: "100",
  aadha: "0.5", adha: "0.5", half: "0.5",
  paav: "0.25", pav: "0.25", pau: "0.25",
  dedh: "1.5",
  dhai: "2.5",
  sawa: "1.25",
};

const unitAliases: Record<string, VoiceQuantityUnit> = {
  kg: "kg", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg",
  g: "g", gm: "g", gram: "g", grams: "g",
  l: "l", litre: "l", liter: "l", litres: "l", liters: "l",
  ml: "ml", millilitre: "ml", milliliter: "ml",
  pc: "pc", pcs: "pc", piece: "pc", pieces: "pc",
  pack: "pc", packs: "pc",
  pouch: "pouch", pouches: "pouch",
  packet: "packet", packets: "packet",
  box: "pc", boxes: "pc", bottle: "pc", bottles: "pc",
};

const countableUnits = new Set<VoiceQuantityUnit>(["pc", "pouch", "packet"]);

function normalizeToken(token: string): string {
  return token.normalize("NFKC").toLowerCase().replace(/[.,!?]+$/g, "");
}

function resolveAmount(token: string): string | null {
  const clean = normalizeToken(token);
  if (/^\d+(?:\.\d{1,3})?$/.test(clean)) return clean;
  return numberWords[clean] ?? null;
}

function resolveUnit(token: string | undefined): VoiceQuantityUnit | null {
  if (!token) return null;
  return unitAliases[normalizeToken(token)] ?? null;
}

/** Expand compact sizes (1kg, 500g, 2l) into separate amount/unit tokens. */
function expandCompactQuantityTokens(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\b(\d+(?:\.\d{1,3})?)(kg|kilo|kilos|kilogram|kilograms|g|gm|gram|grams|ml|l|litre|liter|litres|liters)\b/gi, "$1 $2");
}

/**
 * Parse colloquial quantity phrases from speech tokens.
 * Examples: aadha kilo → 0.5 kg; paav kilo → 0.25 kg; dedh kilo → 1.5 kg;
 * sau gram → 100 g; do pouch → 2 pouch; 1kg → 1 kg.
 */
export function parseSpokenQuantity(raw: string): ParsedSpokenQuantity | null {
  const tokens = expandCompactQuantityTokens(raw).split(/\s+/).filter(Boolean).map(normalizeToken);
  if (!tokens.length) return null;

  for (let i = 0; i < tokens.length; i++) {
    const amount = resolveAmount(tokens[i]);
    if (!amount) continue;
    const unit = resolveUnit(tokens[i + 1]);
    if (!unit) continue;
    if (countableUnits.has(unit) && !/^\d+$/.test(amount)) continue;
    return { quantity: amount, unit };
  }
  return null;
}

/**
 * Convert a spoken quantity into the product's selling unit.
 * Maps g→kg and ml→l fractions; keeps countable units as integers.
 */
export function normalizeQuantityToSellingUnit(
  quantity: string | null | undefined,
  spokenUnit: string | null | undefined,
  sellingUnit: string,
): string {
  if (!quantity || !/^\d{1,12}(?:\.\d{1,3})?$/.test(quantity)) return "";
  const unit = spokenUnit ? (unitAliases[normalizeToken(spokenUnit)] ?? null) : null;
  if (!unit) return "";

  const [whole, fraction = ""] = quantity.split(".");
  const milliunits = Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
  if (!Number.isFinite(milliunits) || milliunits <= 0) return "";

  const sell = normalizeToken(sellingUnit);
  if (countableUnits.has(sell as VoiceQuantityUnit)) {
    if (!countableUnits.has(unit)) return "";
    return milliunits % 1000 === 0 ? String(milliunits / 1000) : "";
  }

  if (sell !== "kg" && sell !== "l") return "";
  if (unit === sell) return String(milliunits / 1000);
  const smaller = sell === "kg" ? "g" : "ml";
  return unit === smaller && milliunits % 1000 === 0 ? String(milliunits / 1_000_000) : "";
}

const priceMarker = "wala|wale|wali|vale|vala|ka|ki|ke";
const amountWord =
  "aadha|adha|half|paav|pav|pau|dedh|dhai|sawa|ek|one|do|two|teen|three|char|chaar|four|paanch|panch|five|chhe|chhah|six|saat|seven|aath|eight|nau|nine|das|ten|bees|tees|chalis|chaalis|pachas|pachaas|saath|sattar|assi|nabbe|sau|hundred|seventy|eighty|ninety|sixty|fifty|forty|thirty|twenty";

/**
 * Extract spoken price-identity hints ("70 wala", "70 vale", "70 ka", "70 rs wala").
 * These identify catalogue variants; they never override selling_price.
 */
export function extractPriceIdentity(raw: string): string | null {
  const text = expandCompactQuantityTokens(raw);
  // 70 wala / 70 vale / 70 ka / 70 rs wala / 70 rupaye wali
  const numeric = text.match(
    new RegExp(`\\b(\\d{1,7}(?:\\.\\d{1,2})?)\\s*(?:(?:rs|rupees?|rupaye|rupay|rupaiye|rupaya|rupiya|rupiye)\\s*)?(?:${priceMarker})\\b`),
  );
  if (numeric) return numeric[1];

  const tokens = text.split(/\s+/).filter(Boolean).map(normalizeToken);
  for (let i = 0; i < tokens.length - 1; i++) {
    const amount = numberWords[tokens[i]];
    if (!amount || !/^\d+(?:\.\d{1,2})?$/.test(amount)) continue;
    let j = i + 1;
    if (/^(rs|rupees?|rupaye|rupay|rupaiye|rupaya|rupiya|rupiye)$/.test(tokens[j])) j += 1;
    if (j < tokens.length && new RegExp(`^(?:${priceMarker})$`).test(tokens[j])) return amount;
  }
  return null;
}

/** Strip quantity and price-identity phrases so remaining tokens can match product names. */
export function stripQuantityAndPriceIdentity(raw: string): string {
  return expandCompactQuantityTokens(raw)
    .replace(
      new RegExp(
        `\\b(\\d{1,7}(?:\\.\\d{1,2})?|${amountWord})\\s*(?:(?:rs|rupees?|rupaye|rupay|rupaiye|rupaya|rupiya|rupiye)\\s*)?(?:${priceMarker})\\b`,
        "gi",
      ),
      " ",
    )
    .replace(
      new RegExp(
        `\\b(\\d{1,12}(?:\\.\\d{1,3})?|${amountWord})\\s+(kg|kilo|kilos|kilogram|kilograms|g|gm|gram|grams|l|litre|liter|litres|liters|ml|pc|pcs|piece|pieces|pack|packs|pouch|pouches|packet|packets|box|boxes|bottle|bottles)\\b`,
        "gi",
      ),
      " ",
    )
    .replace(/\b(?:rs|rupees|rupaye|rupay|rupaiye|rupaya|rupiya|rupiye)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
