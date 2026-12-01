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
const { liveCatalogueSuggestions } = await load(searchJs);

function entry(product) {
  const aliases = (product.aliases || []).map((a) => (typeof a === "string" ? a : a.alias));
  const price = String(product.selling_price);
  const sku = product.sku_code || `${product.brand || ""}-${product.name}`.trim();
  return {
    text: [product.name, product.brand, product.variant, product.package_size, product.package_unit, product.selling_unit, price, `₹${price}`, sku, ...aliases]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
    identifiers: [sku.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
    product: {
      product_id: sku,
      sku_code: sku,
      name: product.name,
      brand: product.brand || "",
      variant: product.variant || "",
      package_size: product.package_size ?? 1,
      package_unit: product.package_unit || product.selling_unit,
      selling_unit: product.selling_unit,
      selling_price: price,
      quantity_on_hand: "0",
      aliases,
    },
  };
}

const g100 = JSON.parse(readFileSync("tests/fixtures/general-store-catalogue-100.json", "utf8"));
const r500 = JSON.parse(readFileSync("tests/fixtures/rural-store-catalogue-500.json", "utf8"));
const items = [...(g100.products || g100), ...(r500.products || r500)];
const catalogue = items.map(entry);
console.log("catalogue size", catalogue.length);

const cases = [
  ["gud day biskit 5 packet", /good day/i, "5"],
  ["good day biscuit 5 packet", /good day/i, "5"],
  ["gud day 5 packet", /good day/i, "5"],
  ["goodday 2 packets", /good day/i, "2"],
  ["parle g 2 packet", /parle/i, "2"],
  ["parleji teen packet", /parle/i, "3"],
  ["marie gold 2 packet", /marie/i, "2"],
  ["surf excel do pouch", /surf/i, "2"],
  ["Do pouch 10 wala Surf Excel", /surf/i, "2"],
  ["10 wala surf", /surf/i, null],
  ["aadha kilo chawal", /rice|chawal/i, "0.5"],
  ["70 wala chawal aadha kilo", /rice|chawal/i, "0.5"],
  // Similar-list coverage: top must still be rice, list should stay multi-hit for browse/pick
  ["chawal", /rice|chawal/i, null],
  ["rice", /rice|chawal/i, null],
  ["biscuit", /biscuit|good day|marie|parle|oreo|bourbon|hide/i, null],
  // Udaipur / Rajasthan kirana speech
  ["70 vale 1kg chaval do", /rice/i, "1"],
  ["70 vale 1 kg chaval", /rice/i, "1"],
  ["70 ka chawal 1kg", /rice/i, "1"],
  ["70 rs wala chawal 1kg", /rice/i, "1"],
  ["sattar wala chaval ek kilo", /rice/i, "1"],
  ["70 ka rice ek kilo de do", /rice/i, "1"],
  ["1kg 70 wala rice", /rice/i, "1"],
  ["chaval 70 wala 1 kg", /rice/i, "1"],
  ["80 wale chawal aadha kilo", /rice/i, "0.5"],
  ["paanch kilo cheeni", /sugar|cheeni/i, "5"],
  ["tata salt 1 packet", /tata|salt/i, "1"],
  ["maggi 2 packet", /maggi/i, "2"],
  ["amul doodh 1 litre", /amul|milk/i, "1"],
  ["lifebuoy sabun 2 piece", /lifebuoy|soap/i, "2"],
  ["hide and seek 1 packet", /hide/i, "1"],
  ["bourbon 3 packet", /bourbon/i, "3"],
  ["oreo 2 packet", /oreo/i, "2"],
  ["colgate toothpaste", /colgate/i, null],
  ["dettol soap 1 piece", /dettol/i, "1"],
  ["fortune oil 1 litre", /fortune|oil/i, "1"],
  ["toor dal 500 gram", /toor|arhar|dal/i, "0.5"],
  ["moong dal aadha kilo", /moong|dal/i, "0.5"],
  ["atta 5 kilo", /atta|aashirvaad|fortune|flour/i, "5"],
  ["bisleri 1 litre", /bisleri|water/i, "1"],
  ["thums up 1 bottle", /thums|thumbs/i, "1"],
  ["red label chai 250 gram", /red label|brook|tea|chai/i, null],
  ["clinic plus shampoo", /clinic/i, null],
  ["wheel detergent 1 kg", /wheel/i, "1"],
  ["ghadi detergent", /ghadi/i, null],
  ["5 packet gud day biskit", /good day/i, "5"],
  ["gudday biskoot", /good day/i, null],
  ["britania good day", /good day/i, null],
  // Bare gud/gur = jaggery, must NOT become Good Day
  ["gud 1 kg", /jaggery|gur|gud/i, "1"],
  ["gur aadha kilo", /jaggery|gur|gud/i, "0.5"],
  // More misspellings / Hinglish / qty order variants
  ["maggie noodles 2 packet", /maggi/i, "2"],
  ["colget paste", /colgate/i, null],
  ["detol sabun", /dettol/i, null],
  ["paav kilo namak", /salt|tata|namak/i, "0.25"],
  ["do litre tel", /\b(oil|fortune|sundrop|dhara|mustard|sunflower|soyabean|groundnut)\b/i, "2"],
  ["teen pouch surf", /surf/i, "3"],
  ["parle-g 4 packet", /parle/i, "4"],
  ["hide n seek 2 packet", /hide/i, "2"],
  ["oreo biskit do packet", /oreo/i, "2"],
  ["good day butter 1 packet", /good day/i, "1"],
  ["saabun lifebuoy", /lifebuoy/i, null],
  ["chai patti red label", /red label|tea/i, null],
  ["500 ml amul milk", /amul|milk/i, null],
  ["please add maggi 1 packet", /maggi/i, "1"],
  ["mujhe parle g chahiye 2 packet", /parle/i, "2"],
  ["xyz unknown product 99", null, null],
  ["random gibberish xyzabc", null, null],
  ["", null, null],
];

let fail = 0;
let pass = 0;
const failures = [];
for (const [speech, expect, qty] of cases) {
  const r = liveCatalogueSuggestions(catalogue, speech);
  const top = r.matches[0];
  const blob = top ? [top.name, top.brand, top.variant, top.sku_code].join(" ") : "";
  const label = top
    ? `${top.brand} ${top.name} ${top.variant} @${top.selling_price} qty=${r.requestedQuantity} unit=${r.requestedUnit} q=${JSON.stringify(r.query)} n=${r.matches.length}`
    : `NONE q=${JSON.stringify(r.query)}`;
  let ok;
  if (expect === null) ok = !top;
  else ok = !!top && expect.test(blob);
  if (ok && qty != null && String(r.requestedQuantity) !== String(qty)) {
    ok = false;
  }
  console.log(ok ? "PASS" : "FAIL", "|", speech, "=>", label);
  if (ok) pass++;
  else {
    fail++;
    failures.push({ speech, expect: String(expect), got: label, qtyWant: qty, qtyGot: r.requestedQuantity });
  }
}
console.log(JSON.stringify({ pass, fail, total: cases.length, failures }, null, 2));
process.exit(fail ? 1 : 0);
