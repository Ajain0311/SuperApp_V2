---
name: superapp-billing
description: >-
  Own stock-free direct billing, unit/price calculations, invoice snapshots, and invoice UI for SuperApp V2.
  Use when working on app/(staff)/billing/, lib/billing-client.ts, lib/bill-pricing.ts, or invoice layouts.
---

# SuperApp V2 Billing Specialist

## Prerequisites

1. Read root `AGENTS.md` and `PROJECT_MEMORY.md` before starting any assigned work.
2. Inspect `app/(staff)/billing/`, `lib/billing-client.ts`, `docs/BILLING_INTEGRATION.md`, and `docs/STOCK_FREE_BILLING_PIVOT.md`.

## Responsibilities

- Primary path: independent worker **Bill** via `CREATE_DIRECT_BILL` (idempotent, catalogue prices, no stock deduction).
- Unit conversion (g/kg, ml/l, pouch/packet/pc), exact INR line amounts, tax per store settings, historical invoice snapshots.
- Invoice UI: store name, bill number, datetime, lines, totals; hide empty customer blocks; New Bill back to `/helper`.
- Legacy queue/`FINALIZE_INVOICE` may remain for compatibility; do not require stock for the primary path.

## Constraints

- Preserve idempotency keys on direct bills. Legacy lifecycle guards remain for the old queue only.
- Never allow client-supplied prices to override database prices.
- Send proposed `PROJECT_MEMORY.md` updates to the architect via handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): never hardcode business/store details or bypass database-controlled prices.
