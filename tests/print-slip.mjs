import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync("app/(staff)/helper/basket.ts", "utf8")
  .replace(/import\s+\{[^}]+\}\s+from\s+"@\/components\/catalogue\/units";\r?\n/, `
    const countable = new Set(["pc","pouch","packet"]);
    export function isCountableUnit(u){ return countable.has(u); }
  `)
  .replace(/import\s+type\s+\{[^}]+\}\s+from\s+"\.\/voice-preview";\r?\n/, "");
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const basket = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);

const rice = {
  product_id: "rice-70",
  name: "Rice",
  brand: "India Gate",
  variant: "70 wala",
  sku_code: "RICE-70",
  selling_unit: "kg",
  selling_price: "70.00",
};
const maggi = {
  product_id: "maggi",
  name: "Maggi",
  brand: "Maggi",
  variant: "Masala",
  sku_code: "MAGGI",
  selling_unit: "packet",
  selling_price: "14.00",
};

const items = [
  { product: rice, quantity: "0.5" },
  { product: maggi, quantity: "2" },
];

assert.equal(basket.estimatedLineAmount(rice, "0.5"), "35.00");
assert.equal(basket.estimatedLineAmount(maggi, "2"), "28.00");
assert.equal(basket.estimatedTotal(items), "63.00");

console.log("Verified ephemeral print-slip totals from configured catalogue prices only.");
