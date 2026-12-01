/**
 * Simulates helper fast path: finalized speech → localBestMatches → auto-add decision.
 * Mirrors app/(staff)/helper/voice-preview.tsx handleFinalSegment policy.
 */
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

const basketJs = ts.transpileModule(
  readFileSync("app/(staff)/helper/basket.ts", "utf8")
    .replace(/import\s+\{[^}]+\}\s+from\s+"@\/components\/catalogue\/units";\r?\n/, `
      const countable = new Set(["pc","pouch","packet"]);
      export function isCountableUnit(u){ return countable.has(u); }
    `)
    .replace(/import\s+type\s+\{[^}]+\}\s+from\s+"\.\/voice-preview";\r?\n/, ""),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const basket = await load(basketJs);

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

function decide(speech) {
  const suggestion = liveCatalogueSuggestions(catalogue, speech);
  const best = localBestMatches(catalogue, suggestion.query, suggestion.priceIdentity);
  const sameName = best.length > 0 && best.every(
    (row) => String(row.name ?? "").trim().toLowerCase() === String(best[0].name ?? "").trim().toLowerCase(),
  );
  const canAuto = best.length === 1 || (best.length > 1 && !!suggestion.priceIdentity) || sameName;
  const product = canAuto && best[0] ? best[0] : null;
  let addQty = null;
  let line = null;
  if (product) {
    addQty = suggestion.requestedQuantity || "1";
    line = basket.estimatedLineAmount(product, String(addQty));
  }
  let action = "no-match";
  if (product) action = "auto-add";
  else if (best.length > 0 || suggestion.matches.length > 0) action = "pick-list";
  return {
    speech,
    micStop: true,
    skipGroq: true,
    action,
    priceIdentity: suggestion.priceIdentity,
    qty: suggestion.requestedQuantity,
    unit: suggestion.requestedUnit,
    nBest: best.length,
    product: product ? `${product.brand} ${product.name} ${product.variant} @${product.selling_price}` : null,
    lineAmount: line,
  };
}

const cases = [
  ["70 vale 1kg chaval do", "auto-add", /rice/i, "1"],
  ["70 ka chawal 1kg", "auto-add", /rice/i, "1"],
  ["maggi 2 packet", "auto-add", /maggi/i, "2"],
  ["oreo 2 packet", "auto-add", /oreo/i, "2"],
  ["10 wale Surf Excel ke do pouch", "auto-add", /surf/i, "2"],
  ["mix dal sau gram", "auto-add", /dal|mix/i, "0.1"],
  ["aadha kilo cheeni", "auto-add", /sugar|cheeni/i, "0.5"],
  ["parleji teen packet", "auto-add", /parle/i, "3"],
  ["gud day biskit 5 packet", "auto-add", /good day/i, "5"],
  ["chawal", "auto-add", /rice/i, null], // same product name ties → top rice
  ["tel", "pick-list", null, null], // sunflower vs groundnut oil → pick list
  ["xyz gibberish", "no-match", null, null],
];

let pass = 0;
let fail = 0;
const failures = [];
for (const [speech, expectAction, expectProduct, expectQty] of cases) {
  const r = decide(speech);
  let ok = r.action === expectAction && r.micStop && r.skipGroq;
  if (ok && expectProduct) ok = !!r.product && expectProduct.test(r.product);
  if (ok && expectQty != null) ok = String(r.qty) === String(expectQty);
  if (ok && r.action === "auto-add") ok = r.lineAmount != null;
  console.log(ok ? "PASS" : "FAIL", "|", speech, "=>", r.action, r.product, `qty=${r.qty}`, `line=${r.lineAmount}`, `nBest=${r.nBest}`);
  if (ok) pass++;
  else {
    fail++;
    failures.push({ speech, expectAction, expectQty, got: r });
  }
}

// Basket merge: same SKU spoken twice combines qty
const maggi = decide("maggi 1 packet");
const once = basket.applyBasketChanges([], [{
  action: "ADD",
  product: catalogue.find((e) => /maggi/i.test(e.product.name + e.product.brand)).product,
  quantity: "1",
}]);
assert.ok(once.items);
const twice = basket.applyBasketChanges(once.items, [{
  action: "ADD",
  product: once.items[0].product,
  quantity: "2",
}]);
assert.equal(twice.items[0].quantity, "3");

console.log(JSON.stringify({ pass, fail, total: cases.length, failures, maggiLine: maggi.lineAmount }, null, 2));
process.exit(fail ? 1 : 0);
