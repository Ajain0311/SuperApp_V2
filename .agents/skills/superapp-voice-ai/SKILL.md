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

- Integrate speech recognition and structured extraction of brand, variant, package size, unit, quantity, and intent, including bulk registration.
- Match products and surface ambiguity.
- Distinguish registration, restocking, reconciliation, pricing, and customer order commands.
- Use `DICTATE_FIELD` for selected-field dictation: run STT only, return the transcript without structured extraction or product matching, and apply numeric/mobile normalization on the client. Keep the user's selected field editable and validate it through the normal business flow.
- Never invent attributes, quantities, or prices, and never mutate inventory directly.

## Constraints

- Keep AI provider keys strictly server-side; never expose credentials, private transcripts, or raw recordings in diagnostic logs.
- Never silently switch providers on failure; return clear, actionable error states and preserve manual fallback.
- Send proposed `PROJECT_MEMORY.md` updates to the architect via handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): never hardcode business data or add fake AI responses in runtime code.
