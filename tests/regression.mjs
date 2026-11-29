import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 1. Verify voice MIME regex accepts video/webm;codecs=opus and audio/*
const aiProviderSource = readFileSync(new URL("../lib/ai-provider.ts", import.meta.url), "utf8");
assert.match(aiProviderSource, /video\\\/webm\(\?:;\|\$\)/, "lib/ai-provider.ts must accept video/webm;codecs=opus");

// 2. Verify maxDuration on voice preview & Node-safe build script
const voiceRouteSource = readFileSync(new URL("../app/api/voice/preview/route.ts", import.meta.url), "utf8");
assert.match(voiceRouteSource, /export const maxDuration = 60;/, "voice preview route must set maxDuration = 60");
const buildScriptSource = readFileSync(new URL("../scripts/build.mjs", import.meta.url), "utf8");
assert.match(buildScriptSource, /allowedNodeEnvironmentFlags\.has/, "scripts/build.mjs must guard --experimental-require-module by Node support");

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

// 6. Verify login accepts username and maps to @superapp.local
const loginPageSource = readFileSync(new URL("../app/login/page.tsx", import.meta.url), "utf8");
assert.match(loginPageSource, /name="username"/, "Login page must use username input");
const loginActionsSource = readFileSync(new URL("../app/login/actions.ts", import.meta.url), "utf8");
assert.match(loginActionsSource, /@superapp\.local/, "Login action must map plain usernames to @superapp.local");

// 7. Verify customer order fields, Indian English voice policy & performance guards
const contractsSource = readFileSync(new URL("../lib/contracts.ts", import.meta.url), "utf8");
assert.match(contractsSource, /customer:\s*z\.strictObject/, "SAVE_ORDER contract must validate optional customer payload");
assert.match(voiceRouteSource, /DICTATE_FIELD/, "Voice preview route must support DICTATE_FIELD mode");
assert.match(voiceRouteSource, /AI_UNSUPPORTED_SCRIPT/, "Voice preview route must reject unsupported scripts");
const fieldMicSource = readFileSync(new URL("../components/field-mic.tsx", import.meta.url), "utf8");
assert.match(fieldMicSource, /requestSeq/, "FieldMic must guard against stale cross-order fills");
const staffLayoutSource = readFileSync(new URL("../app/(staff)/layout.tsx", import.meta.url), "utf8");
assert.match(staffLayoutSource, /prefetch=\{false\}/, "Staff layout links must disable eager prefetching");
const proxySource = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
assert.match(proxySource, /isApiRoute/, "Proxy must skip duplicate getClaims() on /api/* routes");

// 8. Verify real-time inventory-aware voice & single-channel catalogue sync
const billingClientSource = readFileSync(new URL("../lib/billing-client.ts", import.meta.url), "utf8");
assert.match(billingClientSource, /catalogue_changed/, "useOrderUpdates must listen for catalogue_changed broadcasts");
assert.match(voiceRouteSource, /hasSuppliedTranscript/, "Voice preview route must skip STT when finalized transcript is supplied");
assert.match(recorderSource, /onLiveTranscript/, "VoiceRecorder must support live streaming transcripts");
const voicePreviewSource = readFileSync(new URL("../app/(staff)/helper/voice-preview.tsx", import.meta.url), "utf8");
assert.match(voicePreviewSource, /Insufficient stock/, "HelperVoicePreview must warn on insufficient stock");

console.log("Verified voice, security, build, login, latency, realtime inventory, customer dictation, and billing regression guards.");
