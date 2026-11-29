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

console.log("Verified Indian English voice normalization, mobile/numeric dictation, and unsupported script rejection.");
