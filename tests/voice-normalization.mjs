import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const tsSource = readFileSync(new URL("../lib/voice-field.ts", import.meta.url), "utf8");
const jsCode = ts.transpileModule(tsSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mod = await import(`data:text/javascript;base64,${Buffer.from(jsCode).toString("base64")}`);
const { convertAsciiDigits, hasUnsupportedScript, normalizeTextToIndianEnglish, normalizeDictation } = mod;

// 1. Indian English / Hinglish context-aware normalization
assert.equal(normalizeTextToIndianEnglish("Do packet Amul doodh"), "2 packets Amul milk");
assert.equal(normalizeTextToIndianEnglish("Paanch kilo chawal"), "5 kg rice");
assert.equal(normalizeTextToIndianEnglish("Rahul Sharma"), "Rahul Sharma");
assert.equal(normalizeTextToIndianEnglish("Pachaas rupaye"), "50 rupees");
assert.equal(normalizeTextToIndianEnglish("Aadha kilo cheeni"), "0.5 kg sugar");
assert.equal(normalizeTextToIndianEnglish("Samaan alag pack karna"), "Pack items separately");
assert.equal(normalizeTextToIndianEnglish("Do not pack this"), "Do not pack this");
assert.equal(normalizeTextToIndianEnglish("gud day biskit 5 packet"), "good day biscuit 5 packets");
assert.equal(normalizeTextToIndianEnglish("gudday biskoot"), "good day biscuit");
assert.equal(normalizeTextToIndianEnglish("parleji teen packet"), "parle g 3 packets");
assert.equal(normalizeTextToIndianEnglish("britania maggie"), "britannia maggi");
assert.equal(normalizeTextToIndianEnglish("70 vale 1kg chaval do"), "70 vale 1 kg rice");
assert.equal(normalizeTextToIndianEnglish("70 ka chawal 1kg"), "70 ka rice 1 kg");
// Bare jaggery speech must stay "gud" (not rewritten to good day)
assert.match(normalizeTextToIndianEnglish("gud 1 kg"), /\bgud\b/i);
assert.doesNotMatch(normalizeTextToIndianEnglish("gud 1 kg"), /good day/i);

// 2. Numeric & mobile dictation
assert.equal(normalizeDictation("Pachaas rupaye", "number"), "50");
assert.equal(normalizeDictation("aadha", "number"), "0.5");
assert.equal(normalizeDictation("aadha kilo", "number", "kg"), "0.5");
assert.equal(normalizeDictation("dedh litre", "number", "l"), "1.5");
assert.equal(normalizeDictation("2.5", "number", "kg"), "2.5");
assert.equal(normalizeDictation("nau aath saat chhe paanch char teen do ek shunya", "mobile"), "9876543210");
assert.equal(normalizeDictation("double nine eight seven six five four three two one", "mobile"), "9987654321");
assert.equal(normalizeDictation("98765 43210", "mobile"), "9876543210");
assert.equal(normalizeDictation("12345", "mobile"), null);

// 3. Unsupported script detection & rejection (Urdu, Devanagari, Arabic)
assert.equal(hasUnsupportedScript("Rahul Sharma"), false);
assert.equal(hasUnsupportedScript("2 packets Amul milk"), false);
assert.equal(hasUnsupportedScript("दो पैकेट अमूल दूध"), true);
assert.equal(hasUnsupportedScript("دو پیکٹ امول دودھ"), true);
assert.equal(hasUnsupportedScript("راہول شرما"), true);
assert.equal(normalizeDictation("राहुल शर्मा", "text"), null);
assert.equal(normalizeDictation("دو پیکٹ", "text"), null);
assert.equal(convertAsciiDigits("५०"), "50");
assert.equal(normalizeDictation("५०", "number"), "50");

// 4. Progressive live catalogue matching (lib/helper-search.ts) — stock is non-blocking
const qtyJs = ts.transpileModule(readFileSync(new URL("../lib/voice-quantity.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const matchJs = ts.transpileModule(readFileSync(new URL("../lib/catalogue-match.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const searchSource = readFileSync(new URL("../lib/helper-search.ts", import.meta.url), "utf8")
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
globalThis.__normalizeTextToIndianEnglish = normalizeTextToIndianEnglish;
const searchMod = await import(`data:text/javascript;base64,${Buffer.from(searchJs).toString("base64")}`);
const { liveInventorySuggestions, assessStock } = searchMod;

const sampleCatalogue = [
  {
    text: "amul gold milk 500 ml 500ml amul-gold-500",
    identifiers: ["amul-gold-500"],
    product: { product_id: "p1", sku_code: "AMUL-GOLD-500", name: "Milk", brand: "Amul", variant: "Gold", package_size: 500, package_unit: "ml", selling_unit: "pc", selling_price: "34", quantity_on_hand: "0" },
  },
  {
    text: "amul taaza milk 500 ml 500ml amul-taaza-500",
    identifiers: ["amul-taaza-500"],
    product: { product_id: "p2", sku_code: "AMUL-TAAZA-500", name: "Milk", brand: "Amul", variant: "Taaza", package_size: 500, package_unit: "ml", selling_unit: "pc", selling_price: "28", quantity_on_hand: "5" },
  },
  {
    text: "amul butter 100 g 100g amul-butter-100",
    identifiers: ["amul-butter-100"],
    product: { product_id: "p3", sku_code: "AMUL-BUTTER-100", name: "Butter", brand: "Amul", variant: "Salted", package_size: 100, package_unit: "g", selling_unit: "pc", selling_price: "56", quantity_on_hand: "12" },
  },
];

assert.equal(liveInventorySuggestions(sampleCatalogue, "Amul").matches.length, 3);
const amulMilk = liveInventorySuggestions(sampleCatalogue, "Amul milk");
assert.ok(amulMilk.matches.length >= 2);
assert.equal(amulMilk.matches[0].name, "Milk");
assert.ok(amulMilk.matches.some((row) => row.sku_code === "AMUL-GOLD-500"));
assert.ok(amulMilk.matches.some((row) => row.sku_code === "AMUL-TAAZA-500"));
const taaza = liveInventorySuggestions(sampleCatalogue, "Do packet Amul Taaza 500ml");
assert.equal(taaza.requestedQuantity, "2");
assert.equal(taaza.requestedUnit, "packet");
assert.ok(taaza.matches.length >= 1);
assert.equal(taaza.matches[0].sku_code, "AMUL-TAAZA-500");

assert.equal(assessStock(sampleCatalogue[0].product, "1", 0).outOfStock, false);
assert.equal(assessStock(sampleCatalogue[1].product, "10", 0).insufficient, false);
assert.equal(assessStock(sampleCatalogue[1].product, "3", 3).insufficient, false);
assert.equal(assessStock(sampleCatalogue[1].product, "3", 2).outOfStock, false);

console.log("Verified Indian English voice normalization, progressive catalogue matching, non-blocking stock assessment, and unsupported script rejection.");
