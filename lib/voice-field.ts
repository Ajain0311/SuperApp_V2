export type DictationKind = "text" | "mobile" | "number";

const UNSUPPORTED_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0900-\u097F]|(?!\p{Script=Latin})\p{L}/u;

export function convertAsciiDigits(text: string): string {
  return text
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x0966))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

export function hasUnsupportedScript(text: string): boolean {
  return UNSUPPORTED_SCRIPT.test(convertAsciiDigits(text));
}

const words = new Map<string, number>();
for (const [value, spellings] of [
  [0, "zero oh shunya"], [1, "one ek"], [2, "two do"], [3, "three teen"],
  [4, "four char chaar"], [5, "five paanch panch"], [6, "six chhe chhah"],
  [7, "seven saat"], [8, "eight aath"], [9, "nine nau"], [10, "ten das"],
  [11, "eleven gyarah"], [12, "twelve barah"], [13, "thirteen terah"],
  [14, "fourteen chaudah"], [15, "fifteen pandrah"], [16, "sixteen solah"],
  [17, "seventeen satrah"], [18, "eighteen atharah"], [19, "nineteen unnees unnis"],
  [20, "twenty bees bis"], [21, "ikkees ikkis"], [22, "baees bais"], [23, "tees tees"],
  [24, "chaubees chaubis"], [25, "pachchees pachchis"], [30, "thirty tees tis"],
  [40, "forty chalis chaalis"], [45, "paintalis"], [50, "fifty pachas pachaas"],
  [60, "sixty saath sath"], [70, "seventy sattar"], [75, "pachhattar"],
  [80, "eighty assi"], [90, "ninety nabbe"],
] as const) {
  for (const word of spellings.split(" ")) words.set(word, value);
}

const units: Record<string, string> = {};
for (const [unit, terms] of Object.entries({
  pc: "piece pieces pc packet packets pack packs pcs",
  kg: "kg kilo kilos kilogram kilograms",
  g: "g gm gram grams",
  l: "l litre liter litres liters",
  ml: "ml millilitre milliliter",
})) {
  for (const term of terms.split(" ")) units[term] = unit;
}

const retailNumberWordValues: Record<string, string> = {
  ek: "1", one: "1", do: "2", two: "2", teen: "3", three: "3", char: "4", chaar: "4", four: "4",
  paanch: "5", panch: "5", five: "5", chhe: "6", chhah: "6", six: "6", saat: "7", seven: "7",
  aath: "8", eight: "8", nau: "9", nine: "9", das: "10", ten: "10", gyarah: "11", eleven: "11",
  barah: "12", twelve: "12", pandrah: "15", fifteen: "15", bees: "20", twenty: "20",
  pachchis: "25", pachchees: "25", tees: "30", thirty: "30", chalis: "40", chaalis: "40", forty: "40",
  pachas: "50", pachaas: "50", fifty: "50", saath: "60", sixty: "60", sattar: "70", seventy: "70",
  assi: "80", eighty: "80", nabbe: "90", ninety: "90", sau: "100", hundred: "100",
  hazar: "1000", hazaar: "1000", thousand: "1000", aadha: "0.5", adha: "0.5", half: "0.5",
  dedh: "1.5", dhai: "2.5", sawa: "1.25",
};

const unitOrCurrencyToken = new Set([
  "packet", "packets", "pack", "packs", "piece", "pieces", "pc", "pcs", "box", "boxes", "bottle", "bottles",
  "kg", "kilo", "kilos", "kilogram", "kilograms", "g", "gm", "gram", "grams",
  "l", "litre", "liter", "litres", "liters", "ml",
  "rupaye", "rupay", "rupaiye", "rupaya", "rupiya", "rupiye", "rupee", "rupees",
]);

function normalizeRetailToken(token: string, nextLower: string | undefined): string {
  const lower = token.toLowerCase();
  if (Object.hasOwn(retailNumberWordValues, lower) && nextLower && unitOrCurrencyToken.has(nextLower)) {
    return retailNumberWordValues[lower];
  }
  // Deterministic Roman synonyms only — never invent catalogue products.
  // Store-specific Mewari names belong in product aliases (language: local).
  const groceryMap: Record<string, string> = {
    doodh: "milk", dudh: "milk",
    chawal: "rice", chaawal: "rice", chaval: "rice", chavel: "rice", chawalh: "rice",
    cheeni: "sugar", chini: "sugar", shakkar: "sugar", sakkar: "sugar",
    namak: "salt", sabun: "soap", saabun: "soap", saboon: "soap",
    tel: "oil",
    chai: "tea", chaa: "tea",
    atta: "atta", aata: "atta",
    daal: "dal",
    biskit: "biscuit", biskoot: "biscuit", biscut: "biscuit", biscuts: "biscuits", biskits: "biscuits",
    britania: "britannia", britannia: "britannia",
    maggie: "maggi",
    colget: "colgate",
    detol: "dettol",
    kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg",
    gram: "g", grams: "g", gm: "g",
    litre: "l", liter: "l", litres: "l", liters: "l",
    pouch: "pouch", pauch: "pouch",
    packet: "packet", pakit: "packet",
    rupaye: "rupees", rupay: "rupees", rupaiye: "rupees", rupaya: "rupees", rupiya: "rupees", rupiye: "rupees",
    rs: "rupees", inr: "rupees",
  };
  return groceryMap[lower] ?? token;
}

/**
 * Phrase-level kirana speech fixes before token mapping.
 * "gud day" must become Good Day brand — bare "gud"/"gur" stays jaggery.
 */
function normalizeRetailPhrases(text: string): string {
  return text
    .replace(/\b(?:gud|gur)\s*[\s-]?\s*day\b/gi, "good day")
    .replace(/\bgudday\b/gi, "goodday")
    .replace(/\bgood\s*day\b/gi, "good day")
    .replace(/\bparle\s*[\s-]?\s*g\b/gi, "parle g")
    .replace(/\bparleji\b/gi, "parle g")
    .replace(/\bthums\s*up\b/gi, "thums up")
    .replace(/\bthumbsup\b/gi, "thums up")
    .replace(/\bhide\s*(?:n|and|&)\s*seek\b/gi, "hide and seek")
    .replace(/\bred\s*label\b/gi, "red label")
    .replace(/\bclinic\s*plus\b/gi, "clinic plus")
    .replace(/\bsurf\s*excel\b/gi, "surf excel")
    .replace(/\bmarie\s*gold\b/gi, "marie gold");
}

export function normalizeTextToIndianEnglish(raw: string): string {
  let text = convertAsciiDigits(raw).replace(/\s+/g, " ").trim();
  if (!text) return "";

  text = text
    .replace(/\b(?:samaan|saman|items?)\s+alag(?:\s+se)?\s+pack\s+kar(?:na|o|do|dena)?\b/gi, "Pack items separately")
    .replace(/\balag(?:\s+se)?\s+pack\s+kar(?:na|o|do|dena)?\b/gi, "Pack separately")
    .replace(/\b(ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau)\s+sau\b/gi, (_, n: string) =>
      String(Number(retailNumberWordValues[n.toLowerCase()] ?? "1") * 100),
    )
    .replace(/\b(ek|do|teen|char|chaar|paanch|panch|das)\s+(?:hazar|hazaar)\b/gi, (_, n: string) =>
      String(Number(retailNumberWordValues[n.toLowerCase()] ?? "1") * 1000),
    )
    // Compact spoken sizes: 1kg / 500g / 2l → spaced tokens for quantity parsers
    .replace(/\b(\d+(?:\.\d{1,3})?)\s*(kg|kilo|kilos|kilogram|kilograms|g|gm|gram|grams|ml|l|litre|liter|litres|liters)\b/gi, "$1 $2")
    // Shop give/take tail: "chaval do", "de do", "dedo"
    .replace(/\b(?:de\s+do|dedo|de\s+dena|dena|dijiye|dijiye|do|lo|le\s+lo)\s*$/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  text = normalizeRetailPhrases(text);

  const tokens = text.split(" ");
  const mapped: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const cleanNext = tokens[i + 1]?.replace(/[.,!?]+$/, "").toLowerCase();
    const match = tokens[i].match(/^([A-Za-z0-9.]+)([.,!?]*)$/);
    if (!match) {
      mapped.push(tokens[i]);
      continue;
    }
    const [, word, punct] = match;
    let replacement = normalizeRetailToken(word, cleanNext);
    // Pluralize "packet"/"piece" when preceded by a numeric quantity != 1
    const prev = mapped[mapped.length - 1];
    if (prev && /^\d+(?:\.\d+)?$/.test(prev) && Number(prev) !== 1) {
      if (replacement.toLowerCase() === "packet") replacement = "packets";
      else if (replacement.toLowerCase() === "piece") replacement = "pieces";
    }
    mapped.push(replacement + punct);
  }
  return mapped.join(" ").trim();
}

function small(tokens: string[]): number | undefined {
  if (tokens.length === 1) return /^\d{1,12}$/.test(tokens[0]) ? Number(tokens[0]) : words.get(tokens[0]);
  if (tokens.length === 2) {
    const tens = words.get(tokens[0]), ones = words.get(tokens[1]);
    if (tens !== undefined && tens >= 20 && tens % 10 === 0 && ones && ones < 10) return tens + ones;
  }
}

function integer(tokens: string[]): number | undefined {
  for (const [pattern, scale] of [[/^(thousand|hazar|hazaar)$/, 1000], [/^(hundred|sau)$/, 100]] as const) {
    const index = tokens.findIndex((t) => pattern.test(t));
    if (index < 0) continue;
    const count = small(tokens.slice(0, index));
    const rest = tokens.slice(index + 1);
    if (rest[0] === "and") rest.shift();
    const tail = rest.length ? integer(rest) : 0;
    if (!count || count >= scale || tail === undefined || tail >= scale) return;
    return count * scale + tail;
  }
  return small(tokens);
}

export function normalizeDictation(text: string, kind: DictationKind, unit?: string): string | null {
  const asciiText = convertAsciiDigits(text).trim();
  if (!asciiText || hasUnsupportedScript(asciiText)) return null;

  if (kind === "text") {
    const normalized = normalizeTextToIndianEnglish(asciiText);
    return normalized && !hasUnsupportedScript(normalized) ? normalized : null;
  }

  const raw = asciiText.toLowerCase().replace(/[।.!?]+$/, "").trim();
  if (kind === "mobile") {
    const tokens = raw.split(/[\s,-]+/).filter(Boolean);
    const expanded: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] === "double" && tokens[i + 1]) {
        const nextVal = /^\d$/.test(tokens[i + 1]) ? tokens[i + 1] : words.has(tokens[i + 1]) && words.get(tokens[i + 1])! < 10 ? String(words.get(tokens[i + 1])) : "?";
        expanded.push(nextVal, nextVal);
        i++;
      } else {
        expanded.push(/^\d+$/.test(tokens[i]) ? tokens[i] : words.has(tokens[i]) && words.get(tokens[i])! < 10 ? String(words.get(tokens[i])) : "?");
      }
    }
    const digits = expanded.join("");
    return /^[6-9]\d{9}$/.test(digits) ? digits : null;
  }

  let amount = raw
    .replace(/(?:\s*(?:rupees?|rupaye|rupay|rupaiye|rupaya|rupiya|rupiye|percent|%))$/, "")
    .replace(/^₹\s*/, "")
    .trim();
  const unitMatch = amount.match(/\s+(\S+)$/);
  if (unitMatch && Object.hasOwn(units, unitMatch[1])) {
    if (!unit || units[unitMatch[1]] !== unit) return null;
    amount = amount.slice(0, unitMatch.index).trim();
  }
  if (/^(aadha|adha|half)$/.test(amount)) return "0.5";
  if (amount === "sawa") return "1.25";
  if (amount === "dedh") return "1.5";
  if (amount === "dhai") return "2.5";
  if (/^\d{1,12}(?:\.\d{1,3})?$/.test(amount)) return amount;
  const parts = amount.split(/\s+(?:point|decimal)\s+/);
  const whole = integer(parts[0].split(/[\s-]+/));
  if (whole === undefined || parts.length > 2) return null;
  if (parts.length === 1) return String(whole);
  const fraction = parts[1].split(/\s+/).map((t) => /^\d+$/.test(t) ? t : String(words.get(t) ?? "?")).join("");
  return /^\d{1,3}$/.test(fraction) ? String(whole) + "." + fraction : null;
}
