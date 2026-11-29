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

// 4. Progressive live inventory-aware matching & stock validation (lib/helper-search.ts)
const searchSource = readFileSync(new URL("../lib/helper-search.ts", import.meta.url), "utf8")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/lib\/supabase\/browser";\r?\n/, "const createSupabaseBrowserClient = () => null;\n")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/lib\/voice-field";\r?\n/, "")
  .replace(/import\s+type\s+\{[^}]+\}\s+from\s+"[^"]+";\r?\n/g, "");
const searchJs = ts.transpileModule(searchSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const wrappedSearchJs = `const normalizeTextToIndianEnglish = ${normalizeTextToIndianEnglish.toString()};\nconst convertAsciiDigits = ${convertAsciiDigits.toString()};\nconst UNSUPPORTED_SCRIPT = ${/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0900-\u097F]|(?!\p{Script=Latin})\p{L}/u.toString()};\nconst retailNumberWordValues = ${JSON.stringify({
  ek: "1", one: "1", do: "2", two: "2", teen: "3", three: "3", char: "4", chaar: "4", four: "4",
  paanch: "5", panch: "5", five: "5", chhe: "6", chhah: "6", six: "6", saat: "7", seven: "7",
  aath: "8", eight: "8", nau: "9", nine: "9", das: "10", ten: "10", gyarah: "11", eleven: "11",
  barah: "12", twelve: "12", pandrah: "15", fifteen: "15", bees: "20", twenty: "20",
  pachchis: "25", pachchees: "25", tees: "30", thirty: "30", chalis: "40", chaalis: "40", forty: "40",
  pachas: "50", pachaas: "50", fifty: "50", saath: "60", sixty: "60", sattar: "70", seventy: "70",
  assi: "80", eighty: "80", nabbe: "90", ninety: "90", sau: "100", hundred: "100",
  hazar: "1000", hazaar: "1000", thousand: "1000", aadha: "0.5", adha: "0.5", half: "0.5",
  dedh: "1.5", dhai: "2.5", sawa: "1.25",
})};\nconst unitOrCurrencyToken = new Set(["packet","packets","pack","packs","piece","pieces","pc","pcs","box","boxes","bottle","bottles","kg","kilo","kilos","kilogram","kilograms","g","gm","gram","grams","l","litre","liter","litres","liters","ml","rupaye","rupay","rupaiye","rupaya","rupiya","rupiye","rupee","rupees"]);\nfunction normalizeRetailToken(token, nextLower) { const lower = token.toLowerCase(); if (Object.hasOwn(retailNumberWordValues, lower) && nextLower && unitOrCurrencyToken.has(nextLower)) return retailNumberWordValues[lower]; const groceryMap = { doodh: "milk", dudh: "milk", chawal: "rice", chaawal: "rice", cheeni: "sugar", chini: "sugar", shakkar: "sugar", namak: "salt", sabun: "soap", tel: "oil", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg", gram: "g", grams: "g", gm: "g", litre: "l", liter: "l", litres: "l", liters: "l", rupaye: "rupees", rupay: "rupees", rupaiye: "rupees", rupaya: "rupees", rupiya: "rupees", rupiye: "rupees" }; return groceryMap[lower] ?? token; }\n` + searchJs;
const searchMod = await import(`data:text/javascript;base64,${Buffer.from(wrappedSearchJs).toString("base64")}`);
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
assert.equal(liveInventorySuggestions(sampleCatalogue, "Amul milk").matches.length, 2);
const taaza = liveInventorySuggestions(sampleCatalogue, "Do packet Amul Taaza 500ml");
assert.equal(taaza.requestedQuantity, "2");
assert.equal(taaza.requestedUnit, "pc");
assert.equal(taaza.matches.length, 1);
assert.equal(taaza.matches[0].sku_code, "AMUL-TAAZA-500");

assert.equal(assessStock(sampleCatalogue[0].product, "1", 0).outOfStock, true);
assert.equal(assessStock(sampleCatalogue[1].product, "10", 0).insufficient, true);
assert.equal(assessStock(sampleCatalogue[1].product, "3", 3).insufficient, true);
assert.equal(assessStock(sampleCatalogue[1].product, "3", 2).insufficient, false);

console.log("Verified Indian English voice normalization, progressive inventory matching, stock validation, and unsupported script rejection.");
