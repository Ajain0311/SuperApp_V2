export type DictationKind = "text" | "mobile" | "number";

// Recognize complete supported phrases. An unknown word requires manual correction.
const words = new Map<string, number>();
for (const [value, spellings] of [
  [0, "zero oh shunya शून्य जीरो ज़ीरो"], [1, "one ek एक"], [2, "two do दो"], [3, "three teen तीन"],
  [4, "four char chaar चार"], [5, "five paanch panch पांच पाँच"], [6, "six chhe छह छः"],
  [7, "seven saat सात"], [8, "eight aath आठ"], [9, "nine nau नौ"], [10, "ten das दस"],
  [11, "eleven gyarah ग्यारह"], [12, "twelve barah बारह"], [13, "thirteen terah तेरह"],
  [14, "fourteen चौदह"], [15, "fifteen pandrah पंद्रह पन्द्रह"], [16, "sixteen सोलह"],
  [17, "seventeen सत्रह"], [18, "eighteen अठारह"], [19, "nineteen उन्नीस"],
  [20, "twenty bees बीस"], [30, "thirty tees तीस"], [40, "forty chalis चालीस"],
  [45, "paintalis पैंतालीस पैंतालिस"], [50, "fifty pachas पचास"],
  [60, "sixty साठ"], [70, "seventy सत्तर"], [80, "eighty अस्सी"], [90, "ninety नब्बे"],
] as const) for (const word of spellings.split(" ")) words.set(word, value);

const units: Record<string, string> = {};
for (const [unit, terms] of Object.entries({
  pc: "piece pieces pc packet packets pack packs pcs पीस पैकेट",
  kg: "kg kilo kilos kilogram kilograms किलो किलोग्राम", g: "g gram grams ग्राम",
  l: "l litre liter litres liters लीटर", ml: "ml millilitre milliliter मिलीलीटर",
})) for (const term of terms.split(" ")) units[term] = unit;

function small(tokens: string[]): number | undefined {
  if (tokens.length === 1) return /^\d{1,12}$/.test(tokens[0]) ? Number(tokens[0]) : words.get(tokens[0]);
  if (tokens.length === 2) {
    const tens = words.get(tokens[0]), ones = words.get(tokens[1]);
    if (tens !== undefined && tens >= 20 && tens % 10 === 0 && ones && ones < 10) return tens + ones;
  }
}

function integer(tokens: string[]): number | undefined {
  for (const [pattern, scale] of [[/^(thousand|hazar|hazaar|हजार|हज़ार)$/, 1000], [/^(hundred|sau|सौ)$/, 100]] as const) {
    const index = tokens.findIndex(t => pattern.test(t));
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
  if (kind === "text") return text.trim() || null;
  const raw = text.trim().toLowerCase().replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x966))
    .replace(/[।.!?]+$/, "").trim();
  if (kind === "mobile") {
    const parts = raw.split(/[\s,-]+/).map(t => /^\d+$/.test(t) ? t : words.has(t) && words.get(t)! < 10 ? String(words.get(t)) : "?");
    const digits = parts.join("");
    return /^[6-9]\d{9}$/.test(digits) ? digits : null;
  }
  let amount = raw.replace(/(?:\s*(?:rupees?|rupaye|rupay|रुपये|रुपए|रुपया|percent|प्रतिशत|%))$/, "").replace(/^₹\s*/, "");
  const unitMatch = amount.match(/\s+(\S+)$/);
  if (unitMatch && Object.hasOwn(units, unitMatch[1])) {
    if (!unit || units[unitMatch[1]] !== unit) return null;
    amount = amount.slice(0, unitMatch.index);
  }
  if (/^\d{1,12}(?:\.\d{1,3})?$/.test(amount)) return amount;
  const parts = amount.split(/\s+(?:point|decimal|दशमलव)\s+/);
  const whole = integer(parts[0].split(/[\s-]+/));
  if (whole === undefined || parts.length > 2) return null;
  if (parts.length === 1) return String(whole);
  const fraction = parts[1].split(/\s+/).map(t => /^\d+$/.test(t) ? t : String(words.get(t) ?? "?")).join("");
  return /^\d{1,3}$/.test(fraction) ? String(whole) + "." + fraction : null;
}
