# Frontend handoff — stock-free voice billing

**Agent:** superapp-frontend  
**Base:** `dc610f8`  
**Date:** 2026-11-30

## Task performed

Implemented the stock-free billing pivot UI:

1. Admin catalogue configuration (no stock fields)
2. Helper primary voice billing screen with large **Bill** CTA
3. Same-product line combining, mobile-first tap targets, simplified nav labels

## Files created

- `components/catalogue/units.ts`
- `components/catalogue/catalogue-client.ts`
- `components/catalogue/catalogue-form.tsx`
- `components/catalogue/catalogue-list.tsx`
- `components/catalogue/catalogue-manager.tsx`
- `docs/handoffs/frontend-stock-free-billing.md`

## Files modified

- `app/(staff)/admin/page.tsx` — wires `CatalogueManager` (replaces stock inventory entry)
- `app/(staff)/helper/page.tsx` — title Billing
- `app/(staff)/helper/helper-orders.tsx` — voice bill workspace; `CREATE_DIRECT_BILL`; no customer fields; no stock gates; no send-to-counter primary CTA
- `app/(staff)/helper/voice-preview.tsx` — progressive transcript/suggestions; stock shortage UI removed; pouch/packet units; bill copy
- `app/(staff)/helper/basket.ts` — countable units include pouch/packet; combine-on-ADD retained
- `app/(staff)/helper/helper-order-data.ts` — catalogue read without stock gating; pouch/packet allowed
- `app/(staff)/staff-controls.tsx` — local bill key + pending-bill sign-out copy
- `app/(staff)/layout.tsx` — nav labels: Products / Billing (shared layout; required for pivot labels)

## Configuration changes

None. No env vars added.

## Decisions

- **Inline bill success + New Bill** for helpers: `/billing/invoices/[id]` redirects `HELPER` away, and invoice pages are billing-owned, so helpers see totals + New Bill instead of navigating to the print route.
- **`UPSERT_CATALOGUE_PRODUCT`** posts `{ key, product: catalogueProductInput }` per current `lib/contracts.ts`. Edit/deactivate reuse identity + existing `package_size`/`package_unit` (no `product_id` in contract yet).
- **`CREATE_DIRECT_BILL`** uses one client idempotency `key` (UUID); retries reuse the same key.
- **Combine quantities:** `applyBasketChanges` ADD on an existing `product_id` sums quantities into one line.
- Stock warnings / out-of-stock gates removed from helper voice + search + cart. Catalogue admin UI has no stock/opening/min/purchase fields.
- Legacy `AdminInventory` / stock history remain in the repo but are no longer the `/admin` primary surface.

## Tests executed

- `npx tsc --noEmit`: **no errors in frontend-owned paths**. Remaining error is backend-owned `app/api/operations/route.ts` duplicate `UPSERT_CATALOGUE_PRODUCT` switch arm (`TS2678`).
- Browser UAT: **blocked** — root `.env.local` is absent (`Test-Path .env.local` → `False`), so local authenticated staff flows cannot run here.

## Remaining blockers

1. Hosted migration / RPC availability for `upsert_catalogue_product` and `create_direct_bill` (database/backend).
2. Backend route TypeScript error (duplicate UPSERT case) must be fixed before clean `tsc`/build.
3. Helper cannot open digital invoice print page; confirm whether BILLER/ADMIN billing UI also needs a parallel direct-bill entry (out of frontend helper ownership).
4. Voice quantity normalization for `pouch`/`packet` still largely treated via `pc` fallback until Voice AI updates `lib/voice-order-quantity.ts`.

## Recommended next steps

1. Backend: finish UPSERT switch, confirm response shapes (`product_id`, invoice totals).
2. Database: apply additive stock-free migration when backup + `DATABASE_URL` approved.
3. QA: helper Bill idempotent double-tap; admin catalogue save/edit/deactivate; no stock UI on primary paths.
4. Optional: allow HELPER read of own invoices if product wants post-bill receipt view without biller role.

## Proposed PROJECT_MEMORY updates (architect)

- Frontend pivot surfaces live: `/helper` voice billing + `/admin` catalogue manager under `components/catalogue/**`.
- Primary worker CTA is `CREATE_DIRECT_BILL`; queue submit removed from helper primary UX.
