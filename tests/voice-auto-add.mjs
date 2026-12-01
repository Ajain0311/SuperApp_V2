import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function transpile(path) {
  return ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}
async function load(js) {
  return import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
}

const fieldMod = await load(transpile("lib/voice-field.ts"));
const qtyJs = transpile("lib/voice-quantity.ts");
const matchJs = transpile("lib/catalogue-match.ts");
let searchSource = readFileSync("lib/helper-search.ts", "utf8")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/lib\/supabase\/browser";\r?\n/, "const createSupabaseBrowserClient = () => null;\n")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/lib\/voice-field";\r?\n/, "")
  .replace(/import\s+\{[\s\S]*?\}\s+from\s+"@\/lib\/voice-quantity";\r?\n/, "")
  .replace(/import\s+\{[\s\S]*?\}\s+from\s+"@\/lib\/catalogue-match";\r?\n/, "")
  .replace(/import\s+type\s+\{[^}]+\}\s+from\s+"[^"]+";\r?\n/g, "")
  .replace(/const normalize = \(value: string\) => value\.normalize\("NFKC"\)\.toLowerCase\(\)\.trim\(\);\r?\n/, "");
const searchJs = ts.transpileModule(
  `${qtyJs}\n${matchJs}\nconst normalizeTextToIndianEnglish = globalThis.__normalizeTextToIndianEnglish;\n${searchSource}`,
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
globalThis.__normalizeTextToIndianEnglish = fieldMod.normalizeTextToIndianEnglish;
const { liveCatalogueSuggestions, localBestMatches } = await load(searchJs);

function entry(product) {
  const aliases = (product.aliases || []).map((a) => (typeof a === "string" ? a : a.alias));
  const price = String(product.selling_price);
  const sku = product.sku_code || `${product.brand || ""}-${product.name}-${product.variant || ""}`.trim();
  return {
    text: [product.name, product.brand, product.variant, price, sku, ...aliases].filter(Boolean).join(" ").toLowerCase(),
    identifiers: [sku.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
    product: {
      product_id: sku,
      sku_code: sku,
      name: product.name,
      brand: product.brand || "",
      variant: product.variant || "",
      package_size: 1,
      package_unit: product.selling_unit,
      selling_unit: product.selling_unit,
      selling_price: price,
      quantity_on_hand: "0",
      aliases,
    },
  };
}

const g100 = JSON.parse(readFileSync("tests/fixtures/general-store-catalogue-100.json", "utf8"));
const r500 = JSON.parse(readFileSync("tests/fixtures/rural-store-catalogue-500.json", "utf8"));
const catalogue = [...(g100.products || g100), ...(r500.products || r500)].map(entry);

function wouldAutoAdd(speech) {
  const suggestion = liveCatalogueSuggestions(catalogue, speech);
  const best = localBestMatches(catalogue, suggestion.query, suggestion.priceIdentity);
  return {
    unique: best.length === 1,
    top: best[0] ? `${best[0].brand} ${best[0].name} ${best[0].variant}` : null,
    qty: suggestion.requestedQuantity,
    nBest: best.length,
    nSimilar: suggestion.matches.length,
  };
}

// Equal top-score rice variants → pick list (not silent auto-add)
const rice70 = wouldAutoAdd("70 vale 1kg chaval do");
assert.equal(rice70.unique, false);
assert.ok(rice70.nBest >= 2);
assert.equal(rice70.qty, "1");
assert.match(rice70.top ?? "", /rice/i);

const ambiguous = wouldAutoAdd("chawal");
assert.equal(ambiguous.unique, false);
assert.ok(ambiguous.nSimilar >= 2);

const maggi = wouldAutoAdd("maggi 2 packet");
assert.equal(maggi.unique, true);
assert.match(maggi.top ?? "", /maggi/i);
assert.equal(maggi.qty, "2");

const oreo = wouldAutoAdd("oreo 2 packet");
assert.equal(oreo.unique, true);
assert.match(oreo.top ?? "", /oreo/i);

console.log("Verified auto-add gates: unique finals auto-add; tied/ambiguous stay pick-list.");
