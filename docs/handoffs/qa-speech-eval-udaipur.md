# QA: Udaipur kirana speech evaluation suite

Consented, privacy-safe checklist for Hindi / Mewari / Hinglish / Indian English voice billing.
Do **not** treat English TTS as proof of Mewari accuracy.
Do **not** claim Mewari fixed until native phone-mic rows below pass acceptance.

## Constraints

- Recordings: real speakers from the target region; actual general-store background noise when possible.
- Capture device: the shop phone microphone (Android Chrome and installed PWA).
- Consent: store workers only; discard audio after scoring unless the owner keeps a private offline archive.
- App must **not** persist private speech by default (`raw_transcript` is for consented UAT response payloads only).
- Expected rows are independently verified (human listens and writes transcript / product id / qty before scoring the app).

## Metrics (per clip)

| Metric | How to score |
| --- | --- |
| Transcription WER | Optional when transcript is stable Roman text |
| Exact product ID | Pass only if selected / auto-added product id matches expected |
| Quantity accuracy | Pass if qty and unit match expected after catalogue unit conversion |
| Wrong-item auto-add | Fail if app auto-adds a different product without worker pick |
| End-to-end latency | Mic stop → line on basket or Heard/Proposed UI visible |
| Manual correction | Whether worker had to edit transcript or pick from list |
| Provider errors | Timeouts, 429, empty transcript |

## Acceptance

- No incorrect product silently auto-added.
- Clear speech → correct unique product + qty auto-add **or** correct top proposal with one-tap Add.
- Unclear speech → Heard + Proposed pick list (no silent wrong add).
- No mandatory language picker.
- Roman UI text only.

## Clip matrix (fill after consented capture)

Store audio offline outside the repo (e.g. owner private folder). Reference paths below are placeholders.

| ID | Lang | Noise | Length | Speaker | Spoken intent | Expected Roman transcript | Expected product id / label | Expected qty | App action | Product OK | Qty OK | Wrong auto-add | Latency ms | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| U01 | hi | quiet | short | A | ₹70 rice 1 kg | | Rice ₹70/kg | 1 kg | | | | | | |
| U02 | hi | noisy | short | A | ₹80 rice half kg | | Rice ₹80/kg | 0.5 kg | | | | | | |
| U03 | hi | quiet | short | B | mix dal 100 g | | Mix Dal | 0.1 kg | | | | | | |
| U04 | hinglish | quiet | short | A | Surf Excel 10 wale do pouch | | Surf Excel ₹10 pouch | 2 | | | | | | |
| U05 | hinglish | noisy | short | B | maggi 2 packet | | Maggi | 2 | | | | | | |
| U06 | en-IN | quiet | short | A | half kilo sugar | | Sugar | 0.5 kg | | | | | | |
| U07 | mewari | quiet | short | C | (genuine Mewari rice phrase) | | configured alias target | | | | | | | **BLOCKING** |
| U08 | mewari | noisy | short | C | (genuine Mewari oil/dal phrase) | | configured alias target | | | | | | | **BLOCKING** |
| U09 | mewari | quiet | longer | C | multi-word Mewari + qty | | | | | | | | | **BLOCKING** |
| U10 | hi | quiet | short | A | similar names (tel / toilet) | | Oil (not Toilet) | | | | | | | |
| U11 | hinglish | quiet | short | B | remove / quantity correction | | same line qty change | | | | | | | |
| U12 | hi | noisy | short | A | bare chawal (multi rice SKUs) | | pick-list, no silent add | — | pick-list | | | must be false | | |

## Alias setup for Mewari

Owner adds genuine spoken names via existing `PUT_PRODUCT_ALIAS` / admin alias UI with `language: local` (store-scoped `product_aliases`). Do not invent aliases without a real spoken sample.

## Automated harnesses (non-audio)

These prove matching/gates only; they are **not** Mewari STT proof:

- `node tests/voice-auto-add.mjs` — unique-only auto-add gate
- `node tests/voice-fast-path.mjs` — mic-stop / pick-list / qty / line amount
- `node tests/voice-normalization.mjs` — Roman synonyms
- `node tests/voice-quantity.mjs` — qty / price-identity
- `node tests/chaos-voice-match.mjs` — Hinglish edge catalogue match

## Status

- Code path (hi hint, regional prompt, unique-only, Heard/Proposed): implemented in app.
- Native Mewari clips scored: **NOT YET** — leave U07–U09 empty until consented capture.
