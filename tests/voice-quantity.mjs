import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function transpile(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

async function loadModule(js) {
  return import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
}

const qty = await loadModule(transpile("../lib/voice-quantity.ts"));
const {
  parseSpokenQuantity,
  normalizeQuantityToSellingUnit,
  extractPriceIdentity,
  stripQuantityAndPriceIdentity,
} = qty;

assert.deepEqual(parseSpokenQuantity("aadha kilo chawal"), { quantity: "0.5", unit: "kg" });
assert.deepEqual(parseSpokenQuantity("adha kilo"), { quantity: "0.5", unit: "kg" });
assert.deepEqual(parseSpokenQuantity("paav kilo"), { quantity: "0.25", unit: "kg" });
assert.deepEqual(parseSpokenQuantity("pav kilo cheeni"), { quantity: "0.25", unit: "kg" });
assert.deepEqual(parseSpokenQuantity("dedh kilo"), { quantity: "1.5", unit: "kg" });
assert.deepEqual(parseSpokenQuantity("sau gram mix dal"), { quantity: "100", unit: "g" });
assert.deepEqual(parseSpokenQuantity("100 gram mix dal"), { quantity: "100", unit: "g" });
assert.deepEqual(parseSpokenQuantity("do pouch Surf Excel"), { quantity: "2", unit: "pouch" });
assert.deepEqual(parseSpokenQuantity("teen packet"), { quantity: "3", unit: "packet" });
assert.deepEqual(parseSpokenQuantity("char piece"), { quantity: "4", unit: "pc" });
assert.deepEqual(parseSpokenQuantity("1kg chaval"), { quantity: "1", unit: "kg" });
assert.deepEqual(parseSpokenQuantity("70 vale 1kg rice"), { quantity: "1", unit: "kg" });

assert.equal(extractPriceIdentity("70 vale 1kg chaval do"), "70");
assert.equal(extractPriceIdentity("70 ka chawal"), "70");
assert.equal(extractPriceIdentity("70 rs wala rice"), "70");
assert.equal(extractPriceIdentity("sattar wala chaval"), "70");

assert.equal(normalizeQuantityToSellingUnit("100", "g", "kg"), "0.1");
assert.equal(normalizeQuantityToSellingUnit("0.5", "kg", "kg"), "0.5");
assert.equal(normalizeQuantityToSellingUnit("2", "pouch", "pouch"), "2");
assert.equal(normalizeQuantityToSellingUnit("2", "packet", "packet"), "2");
assert.equal(normalizeQuantityToSellingUnit("500", "ml", "l"), "0.5");
assert.equal(normalizeQuantityToSellingUnit("2", "pouch", "kg"), "");

assert.equal(extractPriceIdentity("70 wala chawal aadha kilo"), "70");
assert.equal(extractPriceIdentity("10 wale Surf Excel"), "10");
assert.equal(extractPriceIdentity("Do pouch 10 wali Surf Excel"), "10");
assert.equal(extractPriceIdentity("sattar wala chawal"), "70");
assert.equal(extractPriceIdentity("plain rice only"), null);

assert.match(stripQuantityAndPriceIdentity("70 wala chawal aadha kilo"), /chawal/i);
assert.doesNotMatch(stripQuantityAndPriceIdentity("70 wala chawal aadha kilo"), /\b70\b|\bwala\b|\baadha\b|\bkilo\b/i);

const fieldMod = await loadModule(transpile("../lib/voice-field.ts"));
const qtyJs = transpile("../lib/voice-quantity.ts");
const matchJs = transpile("../lib/catalogue-match.ts");
const searchSource = readFileSync(new URL("../lib/helper-search.ts", import.meta.url), "utf8")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/lib\/supabase\/browser";\r?\n/, "const createSupabaseBrowserClient = () => null;\n")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/lib\/voice-field";\r?\n/, "")
  .replace(/import\s+\{[\s\S]*?\}\s+from\s+"@\/lib\/voice-quantity";\r?\n/, "")
  .replace(/import\s+\{[\s\S]*?\}\s+from\s+"@\/lib\/catalogue-match";\r?\n/, "")
  .replace(/import\s+type\s+\{[^}]+\}\s+from\s+"[^"]+";\r?\n/g, "")
  // catalogue-match already declares normalize in the combined bundle
  .replace(/const normalize = \(value: string\) => value\.normalize\("NFKC"\)\.toLowerCase\(\)\.trim\(\);\r?\n/, "");
const searchJs = ts.transpileModule(
  `${qtyJs}\n${matchJs}\nconst normalizeTextToIndianEnglish = globalThis.__normalizeTextToIndianEnglish;\n${searchSource}`,
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
globalThis.__normalizeTextToIndianEnglish = fieldMod.normalizeTextToIndianEnglish;
const searchMod = await loadModule(searchJs);
const { liveCatalogueSuggestions, assessStock, assessCatalogue, localMatches } = searchMod;

function entry(product, extraText = "") {
  const price = String(product.selling_price);
  return {
    text: [
      product.name, product.brand, product.variant,
      product.package_size, product.package_unit, product.selling_unit, price, `₹${price}`,
      product.sku_code, extraText,
    ].filter(Boolean).join(" ").toLowerCase(),
    identifiers: [product.sku_code.toLowerCase()],
    product,
  };
}

const catalogue = [
  entry({
    product_id: "rice70", sku_code: "RICE-70", name: "Rice", brand: "", variant: "Sona Masoori",
    package_size: 1, package_unit: "kg", selling_unit: "kg", selling_price: "70", quantity_on_hand: "0",
  }, "chawal"),
  entry({
    product_id: "rice80", sku_code: "RICE-80", name: "Rice", brand: "", variant: "Basmati",
    package_size: 1, package_unit: "kg", selling_unit: "kg", selling_price: "80", quantity_on_hand: "0",
  }, "chawal"),
  entry({
    product_id: "mixdal", sku_code: "MIX-DAL", name: "Mix Dal", brand: "", variant: "",
    package_size: 1, package_unit: "kg", selling_unit: "kg", selling_price: "100", quantity_on_hand: null,
  }),
  entry({
    product_id: "surf10", sku_code: "SURF-10", name: "Surf Excel", brand: "Surf Excel", variant: "Easy Wash",
    package_size: 1, package_unit: "pouch", selling_unit: "pouch", selling_price: "10", quantity_on_hand: "0",
  }),
  entry({
    product_id: "goodday", sku_code: "GOOD-DAY", name: "Good Day", brand: "Britannia", variant: "Butter Cookies",
    package_size: 1, package_unit: "packet", selling_unit: "packet", selling_price: "35", quantity_on_hand: "0",
  }, "good day goodday biscuit"),
  entry({
    product_id: "marie", sku_code: "MARIE", name: "Marie Gold", brand: "Britannia", variant: "Standard Pack",
    package_size: 1, package_unit: "packet", selling_unit: "packet", selling_price: "30", quantity_on_hand: "0",
  }, "marie"),
];

const rice70 = liveCatalogueSuggestions(catalogue, "70 wala chawal aadha kilo");
assert.equal(rice70.priceIdentity, "70");
assert.equal(rice70.matches.length, 1);
assert.equal(rice70.matches[0].sku_code, "RICE-70");
assert.equal(rice70.requestedQuantity, "0.5");

const rice80 = liveCatalogueSuggestions(catalogue, "80 wale rice");
assert.equal(rice80.matches[0].sku_code, "RICE-80");

const mixDal = liveCatalogueSuggestions(catalogue, "100 gram mix dal");
assert.equal(mixDal.matches[0].sku_code, "MIX-DAL");
assert.equal(mixDal.requestedQuantity, "0.1");
assert.equal(mixDal.requestedUnit, "g");

const surf = liveCatalogueSuggestions(catalogue, "Do pouch 10 wala Surf Excel");
assert.equal(surf.matches[0].sku_code, "SURF-10");
assert.equal(surf.requestedQuantity, "2");
assert.equal(surf.priceIdentity, "10");

assert.equal(assessStock(catalogue[0].product, "1", 0).outOfStock, false);
assert.equal(assessStock(catalogue[0].product, "99", 0).insufficient, false);
assert.equal(assessCatalogue(catalogue[2].product, "0.1", 0).outOfStock, false);

const goodDaySpoken = liveCatalogueSuggestions(catalogue, "good day");
assert.equal(goodDaySpoken.matches[0].sku_code, "GOOD-DAY");
assert.equal(goodDaySpoken.matches[0].brand, "Britannia");

const goodDayCompact = localMatches(catalogue, "goodday");
assert.equal(goodDayCompact[0].sku_code, "GOOD-DAY");

const goodDayBritannia = localMatches(catalogue, "good day britannia");
assert.equal(goodDayBritannia[0].sku_code, "GOOD-DAY");

const gudDayBiskit = liveCatalogueSuggestions(catalogue, "gud day biskit 5 packet");
assert.equal(gudDayBiskit.matches[0].sku_code, "GOOD-DAY");
assert.equal(gudDayBiskit.requestedQuantity, "5");
assert.equal(gudDayBiskit.requestedUnit, "packet");

const gudDayQtyFirst = liveCatalogueSuggestions(catalogue, "5 packet gud day biskit");
assert.equal(gudDayQtyFirst.matches[0].sku_code, "GOOD-DAY");
assert.equal(gudDayQtyFirst.requestedQuantity, "5");

const guddayBiskoot = liveCatalogueSuggestions(catalogue, "gudday biskoot");
assert.equal(guddayBiskoot.matches[0].sku_code, "GOOD-DAY");

console.log("Verified colloquial quantity normalization, price-identity matching (rice 70 vs 80, mix dal 100g, Surf Excel pouches), Good Day fuzzy max-match including gud-day/biskit speech, and non-blocking stock assessment.");
