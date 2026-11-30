# QA/DevOps handoff — stock-free voice billing

**Agent:** superapp-qa-devops  
**Base commit:** `dc610f8`  
**HEAD at verification:** `dc610f8` (local uncommitted pivot changes present)  
**Date:** 2026-11-30  
**Hosted migration:** **NOT APPLIED** (blocked; local PGlite only)  
**`.env.local`:** absent — no live hosted browser/mic UAT

## Task performed

Mandatory local verification of the stock-free billing pivot: isolated DB migrations, pricing/voice unit tests, typecheck, lint, production build, dependency audit, and static UI/contract review. Wrote this handoff.

## Files created / modified

| Path | Action |
| --- | --- |
| `docs/handoffs/qa-stock-free-billing.md` | Created (this report) |

No product feature code changed. No hosted migration applied. No commits or pushes.

## Results matrix

| Check | Command / method | Result | Evidence |
| --- | --- | --- | --- |
| Isolated migrations (10) + stock-free direct bill | `node tests/isolated-migrations.mjs` | **PASS** | `Applied 10 migrations and verified isolated invoice idempotency, stock deduction, and stock-free direct billing.` Asserts `create_direct_bill` invoice has **0** `stock_movements` and inventory qty remains `0.000`. |
| Bill pricing (0.5×70=35, 0.1×100=10, 2×10=20) | `node tests/bill-pricing.test.mjs` | **PASS** | `bill-pricing tests passed` (also unit normalize g→kg, pouch/packet countable) |
| Voice quantity | `node tests/voice-quantity.mjs` | **PASS** | Colloquial qty, price-identity (70 vs 80 rice, mix dal 100g, Surf pouches), non-blocking stock assessment |
| Voice normalization | `node tests/voice-normalization.mjs` | **PASS** | Indian English normalization, progressive catalogue match, non-blocking stock, unsupported script rejection |
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS** | Exit 0 |
| ESLint | `npm run lint` | **FAIL** (3 errors) | See blockers below — product paths, not fixed by QA |
| Production build | `npm run build` (`node scripts/build.mjs`) | **PASS** | Next.js 16.4.6 compiled; TypeScript finished; routes generated |
| Dependency audit | `npm audit --omit=dev` | **PASS** | `found 0 vulnerabilities` |
| Contracts: `CREATE_DIRECT_BILL` / `UPSERT_CATALOGUE_PRODUCT` | Static `lib/contracts.ts` | **PASS** | Literals at lines 62 and 93 in mutation union |
| Operations RPC keys | Static `app/api/operations/route.ts` | **PASS** | `upsert_catalogue_product({ p_operation_key: input.key, ... })`; `create_direct_bill({ p_operation_key: input.key, p_items })` |
| Catalogue form stock fields | Static `components/catalogue/catalogue-form.tsx` | **PASS** | Fields: category, subcategory, name, brand, variant, selling_price, selling_unit, active, aliases. **No** opening stock / min stock / qty on hand |
| Admin primary surface | Static `app/(staff)/admin/page.tsx` | **PASS** | Wires `CatalogueManager` only |
| Helper bill stock gates | Static helper bill UI + `assessStock` | **PASS** | `CREATE_DIRECT_BILL` Bill CTA; `assessStock` always `outOfStock: false, insufficient: false`; no opening/low-stock UI on bill path |
| Hosted browser / Android / mic UAT | N/A | **NOT RUN** | `.env.local` absent; no live credentials |
| Hosted migration apply | N/A | **BLOCKED** | Per pivot contract — requires backup evidence + `DATABASE_URL` + explicit approval |

## Lint failures (not fixed — outside QA exclusive ownership)

1. `app/(staff)/helper/helper-orders.tsx:169` — `react-hooks/refs`: `useState(billRef.current)` reads ref during render (frontend).
2. `components/catalogue/catalogue-list.tsx:44` — `react-hooks/set-state-in-effect`: synchronous `setLoading(true)` in effect (frontend).
3. `lib/helper-search.ts:149` — `prefer-const`: `matches` never reassigned (voice AI).

Build and typecheck still pass despite lint. Frontend/Voice should clear before treating lint as green.

## Legacy surfaces (expected; not on primary pivot UX)

Still present in codebase (per pivot: keep, stop calling from new path):

- `components/manual-product-entry.tsx` — Opening stock field  
- `components/inventory-catalogue.tsx` / `inventory-actions.tsx` / `inventory-voice.tsx` — low stock filter, RESTOCK / RECONCILE  
- `app/(staff)/admin/dashboard/page.tsx` — low-stock tile + recent `stock_movements`  
- Contracts/API still accept `RESTOCK` / `RECONCILE_STOCK` for ADMIN  

Primary admin Products page and helper Billing path do not expose these for the pivot workflow.

## Configuration changes

None. Hosted Supabase migration `20261130001000_stock_free_billing.sql` remains local-only.

## Decisions

- Reported lint failures without editing frontend/voice exclusive paths (ownership rule).
- Did not claim browser, Android, or microphone coverage.
- Treated legacy inventory UI as acceptable residual surface while catalogue + helper bill meet stock-free acceptance.

## Go-live readiness

| Gate | Status |
| --- | --- |
| Local PGlite stock-free RPC proof | Ready |
| Unit pricing + voice normalization | Ready |
| Typecheck + production build | Ready |
| Lint clean | **Not ready** (3 errors) |
| Hosted migration applied | **Blocked** |
| Hosted authenticated UAT (catalogue upsert, voice bill, idempotent Bill) | **Blocked** (no `.env.local`) |
| Operator backup + `DATABASE_URL` approval | **Blocked** |

**Overall:** Local verification of the pivot implementation is largely green. **Not go-live ready** until hosted migration is explicitly approved/applied, lint is cleared by owning agents, and authenticated UAT runs against `https://martproductfortest.vercel.app/` with restored `.env.local`.

## Remaining blockers

1. Hosted migration blocked (backup + `DATABASE_URL` + operator approval).  
2. `.env.local` absent — no hosted API/browser/mic UAT.  
3. Three ESLint errors on frontend/voice paths.  
4. Live multi-worker voice billing and physical device checks not executed.

## Recommended next steps

1. Frontend: fix helper-orders ref init and catalogue-list effect lint.  
2. Voice AI: `prefer-const` in `lib/helper-search.ts`.  
3. Architect/operator: restore `.env.local`, verify backup, approve apply of `20261130001000_stock_free_billing.sql` only when ready.  
4. Re-run this matrix post-lint; then hosted UAT for catalogue upsert, Bill → invoice, idempotent retry, and zero stock_movements on direct bills.
