# Billing handoff — stock-free direct billing

**Agent:** superapp-billing  
**Base:** `dc610f8`  
**Date:** 2026-11-30

## Task performed

Implemented client-side stock-free billing helpers and invoice UX for the pivot: exact unit conversion, INR line amounts, `CREATE_DIRECT_BILL` client API, quieter stock messaging on the legacy queue, and invoice “New Bill” navigation.

## Files created

| Path | Purpose |
| --- | --- |
| `lib/bill-pricing.ts` | `normalizeQuantityToSellingUnit`, `lineAmount` (client display; server authoritative) |
| `tests/bill-pricing.test.mjs` | Pivot acceptance examples + reject cases |
| `docs/handoffs/billing-stock-free-billing.md` | This handoff |

## Files modified

| Path | Change |
| --- | --- |
| `lib/billing-client.ts` | Added `createDirectBill(key, items)` → `CREATE_DIRECT_BILL`; documented primary vs legacy queue; softened `INSUFFICIENT_STOCK` copy |
| `app/(staff)/billing/invoices/[id]/page.tsx` | Optional customer block; bill number; tax only when `tax_total > 0`; **New Bill** → `/helper`; HELPER may view invoices |
| `app/(staff)/billing/billing-counter.tsx` | Removed stock-unavailable line UI and stock finalize gate; note that helper New Bill is primary |

## Configuration changes

None. No env, migration, or contract edits (those belong to other agents).

## Decisions and reasons

1. **Money path** matches helper `basket.ts` / SQL `round(qty * price, 2)` via scaled BigInt half-up: `(priceCents * qtyMilli + 500) / 1000`.
2. **Unit conversion** supports g↔kg, ml↔l, and same-unit countable `pc`/`pouch`/`packet`; rejects ≤0 and cross-family units.
3. **Legacy queue kept** for compile/history; stock conflict UI de-emphasized rather than deleting the queue.
4. **Invoice HELPER access** required so workers who create direct bills can open the digital bill and return via New Bill.
5. **`createDirectBill` posts to `/api/operations`** with `{ operation, key, items }`. Backend must add Zod + RPC before live use.

## Tests executed

```text
node tests/bill-pricing.test.mjs
→ bill-pricing tests passed
```

Asserted: `0.5×70=35.00`, `0.1×100=10.00`, `2×10=20.00`; 100 g → 0.1 kg; pouch/packet integers; incompatible/zero rejects.

## Remaining blockers

- Backend: `CREATE_DIRECT_BILL` in `lib/contracts.ts` + operations route (not billing-owned).
- Database: stock-free migration / RPC (not billing-owned; hosted apply blocked per pivot).
- Frontend helper cart should call `createDirectBill` for primary Bill UX (frontend-owned `app/(staff)/helper/**`).

## Recommended next steps

1. Backend publishes `CREATE_DIRECT_BILL` contract and wires the RPC.
2. Frontend Bill action on helper uses `createDirectBill` with idempotent UUID key.
3. QA runs pricing tests in CI once `typescript` package integrity is restored (this test uses Node `--experimental-strip-types`).

## Proposed PROJECT_MEMORY updates (architect only)

- Billing client exposes stock-free `createDirectBill`; primary UX is helper New Bill, not queue finalization.
- Shared client pricing helpers live in `lib/bill-pricing.ts`.
