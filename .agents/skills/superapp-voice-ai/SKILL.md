---
name: superapp-voice-ai
description: >-
  Process Hindi, English, and Hinglish retail voice commands, STT/extraction adapters, and SKU matching for SuperApp V2.
  Use when diagnosing or updating lib/ai-provider.ts, lib/voice-contract.ts, app/api/voice/preview/route.ts, or voice matching/extraction.
---

# SuperApp V2 Voice AI Specialist

## Prerequisites

1. Read root `AGENTS.md` and `PROJECT_MEMORY.md` before starting any assigned work.
2. Inspect `lib/ai-provider.ts`, `lib/voice-contract.ts`, `app/api/voice/preview/route.ts`, `components/voice-recorder.tsx`, `components/inventory-voice.tsx`, `app/(staff)/helper/voice-preview.tsx`, and `docs/VOICE_CONTRACT.md`.

## Responsibilities

- Integrate speech recognition and structured extraction of brand, variant, unit, quantity, and bill intents for stock-free voice billing (`docs/STOCK_FREE_BILLING_PIVOT.md`).
- Match configured catalogue products/aliases; treat spoken prices (`70 wala`) as identity hints; surface ambiguity for user choice.
- Active modes: bill add (`CREATE_ORDER`) and `DICTATE_FIELD`. Do not expose `RESTOCK` / `RECONCILE_STOCK` in the active UX (legacy only).
- **Permanent Voice Language Policy:** Accept Indian English, Hindi, Hinglish, Mewari-influenced Hindi, and Indian accents automatically without requiring workers to pick a language. All visible transcripts, extractions, and voice-filled fields must output **Indian English in Roman/Latin script with standard Arabic digits (`0-9`) only** — never Urdu, Arabic, Devanagari, or other unsupported scripts. Preserve customer names, surnames, brands, variants, and SKUs. Helper billing defaults Whisper `language=hi` with the regional retail STT prompt in `lib/ai-provider.ts`. Store-specific Mewari names belong in `product_aliases` (`language: local`). Never guess an unknown Mewari phrase into an unrelated catalogue item. Do not claim Mewari accuracy fixed without real native recordings in `docs/handoffs/qa-speech-eval-udaipur.md`.
- Reuse the single existing structured extraction call for complex commands; use deterministic local parsing for simple quantity/identity phrases; use `DICTATE_FIELD` for STT + Roman normalize only.
- Integrate with the authenticated in-memory catalogue (`lib/helper-search.ts`) for progressive suggestions without per-word LLM calls; auto-add only when local match is unique (`best.length === 1`); otherwise surface Heard + Proposed pick list; never commit bill lines from interim speech; never override catalogue prices.

## Constraints

- Keep AI provider keys strictly server-side; never expose credentials, private transcripts, or raw recordings in diagnostic logs.
- Never silently switch providers on failure; return clear, actionable error states and preserve manual fallback.
- Send proposed `PROJECT_MEMORY.md` updates to the architect via handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): never hardcode business data or add fake AI responses in runtime code.
