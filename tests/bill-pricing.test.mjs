import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runner = `
import assert from "node:assert/strict";
import { normalizeQuantityToSellingUnit, lineAmount } from "./lib/bill-pricing.ts";

assert.equal(lineAmount("0.5", "70"), "35.00");
assert.equal(lineAmount("0.1", "100"), "10.00");
assert.equal(lineAmount("2", "10"), "20.00");

assert.equal(normalizeQuantityToSellingUnit({ quantity: "0.5", fromUnit: "kg", sellingUnit: "kg" }), "0.5");
assert.equal(normalizeQuantityToSellingUnit({ quantity: "100", fromUnit: "g", sellingUnit: "kg" }), "0.1");
assert.equal(normalizeQuantityToSellingUnit({ quantity: "500", fromUnit: "g", sellingUnit: "kg" }), "0.5");
assert.equal(normalizeQuantityToSellingUnit({ quantity: "250", fromUnit: "ml", sellingUnit: "l" }), "0.25");
assert.equal(normalizeQuantityToSellingUnit({ quantity: "2", fromUnit: "pouch", sellingUnit: "pouch" }), "2");
assert.equal(normalizeQuantityToSellingUnit({ quantity: "3", fromUnit: "packet", sellingUnit: "packet" }), "3");
assert.equal(normalizeQuantityToSellingUnit({ quantity: "1", fromUnit: "pc", sellingUnit: "pc" }), "1");

assert.throws(() => lineAmount("0", "70"), /greater than zero/);
assert.throws(() => normalizeQuantityToSellingUnit({ quantity: "0", fromUnit: "kg", sellingUnit: "kg" }), /greater than zero/);
assert.throws(() => normalizeQuantityToSellingUnit({ quantity: "100", fromUnit: "g", sellingUnit: "l" }), /Incompatible/);
assert.throws(() => normalizeQuantityToSellingUnit({ quantity: "2", fromUnit: "pouch", sellingUnit: "packet" }), /Incompatible/);
assert.throws(() => normalizeQuantityToSellingUnit({ quantity: "1.5", fromUnit: "pc", sellingUnit: "pc" }), /whole numbers/);

assert.equal(
  lineAmount(normalizeQuantityToSellingUnit({ quantity: "100", fromUnit: "g", sellingUnit: "kg" }), "100"),
  "10.00",
);
assert.equal(
  lineAmount(normalizeQuantityToSellingUnit({ quantity: "500", fromUnit: "g", sellingUnit: "kg" }), "70"),
  "35.00",
);
assert.equal(
  lineAmount(normalizeQuantityToSellingUnit({ quantity: "2", fromUnit: "pouch", sellingUnit: "pouch" }), "10"),
  "20.00",
);

console.log("bill-pricing tests passed");
`;

const result = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", runner], {
  cwd: root,
  encoding: "utf8",
});
if (result.status !== 0) {
  process.stderr.write(result.stderr || result.stdout || "bill-pricing tests failed\n");
  process.exit(result.status ?? 1);
}
assert.match(result.stdout, /bill-pricing tests passed/);
process.stdout.write(result.stdout);
