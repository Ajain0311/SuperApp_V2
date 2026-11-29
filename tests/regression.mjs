import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 1. Verify voice MIME regex accepts video/webm;codecs=opus and audio/*
const aiProviderSource = readFileSync(new URL("../lib/ai-provider.ts", import.meta.url), "utf8");
assert.match(aiProviderSource, /video\\\/webm\(\?:;\|\$\)/, "lib/ai-provider.ts must accept video/webm;codecs=opus");

// 2. Verify Vercel function region & maxDuration on voice preview
const voiceRouteSource = readFileSync(new URL("../app/api/voice/preview/route.ts", import.meta.url), "utf8");
assert.match(voiceRouteSource, /export const maxDuration = 60;/, "voice preview route must set maxDuration = 60");
const vercelConfig = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
assert.deepEqual(vercelConfig.regions, ["hnd1"], "vercel.json must target hnd1 region");

// 3. Verify operations route uses bounded streaming JSON reader & explicit role allowlist
const opsRouteSource = readFileSync(new URL("../app/api/operations/route.ts", import.meta.url), "utf8");
assert.match(opsRouteSource, /readBoundedJson/, "operations route must bound chunked JSON bodies");
assert.match(opsRouteSource, /allowedRoles/, "operations route must use explicit role allowlist");

// 4. Verify InventoryVoice accepts onManual and VoiceRecorder allows retry in quick mode
const inventoryVoiceSource = readFileSync(new URL("../components/inventory-voice.tsx", import.meta.url), "utf8");
assert.match(inventoryVoiceSource, /onManual\?:/, "InventoryVoice must accept optional onManual prop");
const recorderSource = readFileSync(new URL("../components/voice-recorder.tsx", import.meta.url), "utf8");
assert.match(recorderSource, /\(!quick \|\| error\)/, "VoiceRecorder must allow retrying transcription in quick mode on error");

// 5. Verify 80mm thermal invoice SKU has break-all
const invoicePageSource = readFileSync(new URL("../app/(staff)/billing/invoices/[id]/page.tsx", import.meta.url), "utf8");
assert.match(invoicePageSource, /className="break-all">\{item\.sku_code\}/, "Invoice SKU must have break-all for 80mm thermal printing");

console.log("Verified voice, security, build, and billing regression guards.");
