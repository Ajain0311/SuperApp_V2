# SuperApp V2 — Voice Diagnostic & Fix Report

## 1. Confirmed Root Cause of Vercel Voice Failure

- **Failure Stage:** `POST /api/voice/preview` (`app/api/voice/preview/route.ts:76-77`) -> `speechToText.transcribe()` (`lib/ai-provider.ts:98-101`) -> `providerConfig("STT")` (`lib/ai-provider.ts:45-67`).
- **Root Cause:** Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured in Vercel. Because `GROQ_API_KEY`, `XAI_API_KEY`, and `OPENAI_API_KEY` are all unset, `providerConfig("STT")` returns `null`, `transcribe()` returns `{ ok: false, code: "not_configured" }`, and the API returns `HTTP 503 { error: { code: "AI_NOT_CONFIGURED" } }`.

## 2. Groq Provider & Model Verification (Official Docs)

Evaluated Groq configuration:
- `STT_PROVIDER=groq`
- `EXTRACTION_PROVIDER=groq`
- `GROQ_STT_MODEL=whisper-large-v3-turbo`
- `GROQ_EXTRACTION_MODEL=openai/gpt-oss-20b`

Verified against official Groq documentation:
- **`whisper-large-v3-turbo`**: Supported for multilingual transcription (`FLAC`, `MP3`, `M4A`, `MPEG`, `MPGA`, `OGG`, `WAV`, `WEBM`), max 25 MB on free tier. Free tier limits: 20 RPM, 2,000 RPD, 7,200 audio seconds/hour, 28,800 audio seconds/day.
- **`openai/gpt-oss-20b`**: Supported for `response_format: { type: "json_schema", json_schema: { strict: true } }` token-level constrained decoding.

## 3. Implemented Voice Pipeline Fixes

1. **Vercel Function Timeout & Region (`app/api/voice/preview/route.ts`):** Added `export const maxDuration = 60;` and `export const preferredRegion = "hnd1";` (Tokyo, co-located with `ap-northeast-1` Supabase) so sequential STT + Extraction + RPC does not hit the 10s Hobby timeout or cross-Pacific latency.
2. **Audio MIME Normalization (`lib/ai-provider.ts:99`):** Updated `/^(audio\/|video\/webm(?:;|$))/i` so `video/webm;codecs=opus` is accepted cleanly.
3. **Client Audio Size Guard & Retry (`components/voice-recorder.tsx`, `app/(staff)/helper/voice-preview.tsx`):** Enforced 3.9 MiB client cap before upload; enabled `"Retry transcription"` in `quick` mode when an error occurs so helpers do not have to re-record.
4. **Non-JSON Platform Error & `Retry-After` Handling (`components/inventory-model.ts`, `voice-preview.tsx`, `inventory-voice.tsx`):** Added `readVoiceResponse()` to handle `413`, `502`, `504`, `SUPABASE_NOT_CONFIGURED`, `DATABASE_ERROR`, `MULTIPART_REQUIRED`, and `Retry-After` countdowns; added `AbortSignal.timeout(50_000)` to `InventoryVoice`.
5. **Microphone Error Clarity (`components/voice-recorder.tsx`):** Distinct actionable messages for `NotAllowedError`, `NotFoundError`, `NotReadableError`, and `SecurityError`.
6. **Ambiguity & Manual Fallback (`voice-preview.tsx`, `inventory-voice.tsx`):** Added explicit *"Multiple matching products found — select the right SKU"* prompt, spoken quantity hint on unit mismatch, and `onManual` fallback button in `InventoryVoice` (also fixing the TypeScript build error in `components/admin-inventory.tsx`).

## 4. Remaining User Action Required

Add `STT_PROVIDER=groq`, `EXTRACTION_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_STT_MODEL=whisper-large-v3-turbo`, and `GROQ_EXTRACTION_MODEL=openai/gpt-oss-20b` in Vercel Environment Variables (see `docs/VERCEL_ENV_SETUP.md`) and redeploy.
