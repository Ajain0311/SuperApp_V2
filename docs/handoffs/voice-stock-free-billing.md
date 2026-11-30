# Voice AI handoff — stock-free catalogue billing

**Agent:** superapp-voice-ai  
**Base:** `dc610f8`  
**Pivot:** `docs/STOCK_FREE_BILLING_PIVOT.md`

## Task performed

Voice billing against configured catalogue: colloquial quantity + price-identity parsing, catalogue match text includes selling price / pouch|packet units, CREATE_ORDER extraction treats spoken prices as identity (catalogue price authority), preview no longer gates on stock.

## Files created / modified

| Path | Change |
| --- | --- |
| `lib/voice-quantity.ts` | **New.** `parseSpokenQuantity`, `normalizeQuantityToSellingUnit`, `extractPriceIdentity`, `stripQuantityAndPriceIdentity` |
| `lib/helper-search.ts` | Match text includes `selling_price` + unit; `liveCatalogueSuggestions` (+ `liveInventorySuggestions` alias); price-identity filter; pouch/packet units; `assessStock` / `assessCatalogue` never block; sync still selects `inventory(quantity)` but matching works at 0/null; no `subcategory` select |
| `lib/voice-contract.ts` | Document RESTOCK/RECONCILE as legacy; `selling_price` on CREATE_ORDER = identity hint; units via widened `packageUnit` |
| `lib/ai-provider.ts` | CREATE_ORDER instructions: aadha/paav/dedh kilo, 100 gram, do pouch, 70 wala chawal, 10 wala Surf Excel; price words = identity |
| `app/api/voice/preview/route.ts` | Keep `selling_price` identity hint for CREATE_ORDER; prefer price-matched candidate; inventory soft-fail; no stock shortage gate; quantity via `normalizeQuantityToSellingUnit` |
| `tests/voice-quantity.mjs` | **New.** Quantity + rice 70 vs 80 + mix dal 100g + Surf Excel pouch cases |
| `tests/voice-normalization.mjs` | Updated for non-blocking stock + packet unit |

Not edited (out of ownership): `helper-orders.tsx`, migrations, `contracts.ts`, `PROJECT_MEMORY.md`, `docs/VOICE_CONTRACT.md`.

## Decisions

1. Spoken `N wala/wale/wali` (and number-word forms like `sattar wala`) → price-identity hint only; never overrides catalogue `selling_price`.
2. `assessStock` always returns `outOfStock: false` / `insufficient: false` so existing frontend gates stop blocking without editing Frontend-owned files.
3. Preview still attaches `quantity_on_hand` when inventory rows exist (compat) but does not require stock or reject CREATE_ORDER on shortage; inventory query errors soften to null.
4. `subcategory` omitted from catalogue select until hosted column exists (PostgREST fails on missing columns).
5. Interim speech remains suggestion-only (no LLM per word; no commits) — unchanged.

## Acceptance examples covered in tests

1. `70 wala chawal aadha kilo` → Rice ₹70, qty `0.5` kg  
2. `100 gram mix dal` → Mix Dal, qty `0.1` kg  
3. `Do pouch 10 wala Surf Excel` → Surf Excel ₹10, qty `2` pouch  
4. `80 wale rice` disambiguates from ₹70 rice  

## Tests executed

```text
node tests/voice-quantity.mjs
→ Verified colloquial quantity normalization, price-identity matching (...), and non-blocking stock assessment.

node tests/voice-normalization.mjs
→ Verified Indian English voice normalization, progressive catalogue matching, non-blocking stock assessment, and unsupported script rejection.
```

`npx tsc --noEmit`: no errors in owned voice files. Unrelated existing error: `UPSERT_CATALOGUE_PRODUCT` not yet in mutation union consumed by `app/api/operations/route.ts` (Backend).

## Proposed PROJECT_MEMORY updates (architect)

- Voice path pivoted to stock-free catalogue billing; `lib/voice-quantity.ts` owns colloquial qty + price-identity.
- `liveCatalogueSuggestions` / non-blocking `assessStock` replace stock-gated interim matching semantics.
- CREATE_ORDER extraction keeps spoken price as identity hint; catalogue price remains billing authority.

## Remaining blockers / next steps

1. **Frontend:** Remove stock labels/gates in `helper-orders.tsx` / `voice-preview.tsx`; wire bill UX to `CREATE_DIRECT_BILL`; widen `VoiceOrderProduct.selling_unit` for `pouch` \| `packet`; prefer `normalizeQuantityToSellingUnit` for pouch/packet lines.
2. **Backend/DB:** Hosted migration for units/subcategory/`create_direct_bill` when approved; finish `UPSERT_CATALOGUE_PRODUCT` type wiring if still open.
3. **Architect:** Refresh `docs/VOICE_CONTRACT.md` + `PROJECT_MEMORY.md` from this handoff.
4. Optional: map Hindi price words beyond identity-adjacent forms; keep RESTOCK/RECONCILE out of worker UI.
