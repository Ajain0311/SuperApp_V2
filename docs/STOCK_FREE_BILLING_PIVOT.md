# Stock-free general store voice billing — pivot contract

**Status:** Binding architecture contract for the product pivot.  
**Starting commit:** `dc610f8`  
**Hosted migration:** Blocked until operator verifies recoverable backup + provides `DATABASE_URL`. Local PGlite verification only until then.

## Permanent product objective

This application is a **stock-free, voice-first retail billing PWA** using a configured product-and-price catalogue.

It is **not** an inventory management system. Do not reintroduce stock quantity, restock, reconcile, low-stock, stock movement UI, or stock deduction on the active billing path.

## Workflow

### Owner (ADMIN) — catalogue configuration

Fields: category, optional subcategory, product name, optional brand, variant/description, selling price, price base unit (`kg` | `l` | `pc` | `pouch` | `packet`), optional voice aliases, active flag.

No stock quantity, opening stock, min stock, purchase cost requirement, or restock UI on the active form.

Product identity stays distinct by `(store, name, brand, variant, package, selling_unit)` even when names overlap (e.g. Rice ₹70/kg vs Rice ₹80/kg).

Internal `sku_code` / product UUID remain for identity and invoice history; owners need not manage physical inventory.

### Worker (HELPER / BILLER / ADMIN) — voice billing

1. New Bill (local cart; no customer fields).
2. Speak items; match configured catalogue + aliases.
3. Spoken price phrases (`70 wala`, `10 wala`) are **identity attributes**, never price overrides.
4. Ambiguous matches require explicit choice; never invent product/price/variant.
5. Edit quantity / remove lines.
6. **Bill** → server creates immutable digital invoice (catalogue prices only).
7. **New Bill**.

Three workers bill independently on their phones. No central billing queue is required for this UX. Legacy queue/`FINALIZE_INVOICE` remains in the codebase for historical orders but is not the primary path.

## Architecture decisions

| Decision | Reason |
| --- | --- |
| Direct `CREATE_DIRECT_BILL` RPC | Matches requested Bill → digital invoice UX; idempotent via existing operation keys |
| Leave `inventory` / `stock_movements` tables | Additive safety; no drop/truncate of production data; mark legacy |
| New bill path skips stock locks and `change_stock` | Stock-free product requirement |
| Extend units with `pouch` / `packet` | General-store packaged SKUs priced per pouch/packet |
| Add nullable/default `subcategory` | Optional owner taxonomy without breaking existing rows |
| Catalogue upsert sets `mrp = selling_price`, `purchase_price = 0`, inventory row qty `0` | Satisfy legacy NOT NULL / FK without exposing inventory UX |
| Combine same product lines by summing quantity in worker cart | Clear rule; server bills exact line list sent |
| Preserve tax snapshot rules from store settings | Lawful invoice continuity |

## Shared contracts

### Catalogue product (API / UI)

```ts
{
  name: string;
  brand?: string;          // default ""
  category: string;
  subcategory?: string;    // default ""
  variant?: string;        // default ""
  selling_price: string;   // decimal money, catalogue authority
  selling_unit: "kg" | "l" | "pc" | "pouch" | "packet";
  package_size?: string;   // default "1"
  package_unit?: string;   // aligned with selling_unit family
  aliases?: { alias: string; language: "hi" | "en" | "hinglish" | "local" }[];
  active?: boolean;
}
```

### Bill line (client → server)

```ts
{ product_id: uuid; quantity: string /* > 0, decimal */ }
```

Server reloads `selling_price`, `gst_rate`, identity fields from `products`. Client-supplied prices are ignored.

### `CREATE_DIRECT_BILL` operation

- Auth: active profile; roles `HELPER` | `BILLER` | `ADMIN`; store-scoped.
- Input: `{ operation: "CREATE_DIRECT_BILL", key: uuid, items: BillLine[] }` (1–100 items).
- Behavior (single transaction):
  1. Idempotency via existing `private.finish_operation` / operation key table.
  2. Lock/share active products for item IDs; reject inactive/missing/wrong-store.
  3. Validate quantities (no zero/negative; integer when unit is countable: `pc`|`pouch`|`packet`).
  4. Insert `orders` row terminal `COMPLETED` (helper as creator; no claim queue).
  5. Insert `order_items`; compute quote with existing `private.billing_line_amounts` / tax rules.
  6. Insert `invoices` + `invoice_items` snapshots (name, brand, variant, units, unit_price, amounts).
  7. **Do not** read inventory as a prerequisite; **do not** call `private.change_stock`.
  8. Audit `CREATE_DIRECT_BILL`.
- Output: `{ invoice_id, order_id, subtotal, tax_total, total }` (amounts as text decimals).

### Voice

- Modes active in UI: catalogue match for billing (`CREATE_ORDER` / bill add) and field dictation.
- Remove `RESTOCK`, `RECONCILE_STOCK` from worker/admin active voice workflows (types may remain for backward parse compatibility but must not be offered).
- Normalize colloquial quantities to canonical units before add:
  - aadha kilo → 0.5 kg; paav kilo → 0.25 kg; dedh kilo → 1.5 kg; sau gram → 0.1 kg (when product is ₹/kg).
- Price-as-identity: extract spoken price tokens into match hints; never override catalogue `selling_price`.
- Interim browser speech: suggestions only; never commit bill lines until finalized + confirmed.
- Roman-script Indian English output only.

### Unit conversion (billing)

| Spoken / entered | Canonical for ₹/kg product |
| --- | --- |
| 0.5 kg, aadha kilo | 0.5 kg |
| 100 g, sau gram | 0.1 kg |
| 2 pouch | 2 pouch (countable) |

Amount = quantity_in_selling_unit × catalogue `selling_price`, then existing INR rounding.

## Exclusive file ownership (this pivot)

| Agent | Exclusive paths |
| --- | --- |
| Architect | `PROJECT_MEMORY.md`, `AGENTS.md`, `docs/STOCK_FREE_BILLING_PIVOT.md`, `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md`, `docs/BILLING_INTEGRATION.md`, `docs/VOICE_CONTRACT.md`, `docs/TASKS.md`, `.agents/skills/*/SKILL.md` (product-objective updates) |
| Database | `supabase/migrations/20261130001000_stock_free_billing.sql`, `docs/DATABASE_SCHEMA.md` |
| Backend | `lib/contracts.ts`, `app/api/operations/route.ts`, `app/api/admin/inventory/route.ts` (catalogue read shape), new helpers under `lib/catalogue-ops.ts` if needed |
| Voice AI | `lib/voice-contract.ts`, `lib/ai-provider.ts`, `app/api/voice/preview/route.ts`, `lib/helper-search.ts`, `lib/voice-quantity.ts` (new if needed) |
| Frontend | `app/(staff)/helper/**`, `app/(staff)/admin/page.tsx` and catalogue UI components under `components/catalogue/**` (new), `app/(staff)/staff-controls.tsx` nav labels |
| Billing | `lib/billing-client.ts`, `app/(staff)/billing/invoices/**`, `lib/money.ts` / unit helpers if present, invoice print copy |
| QA/DevOps | `tests/**` for pivot fixtures, `docs/TEST_REPORT.md` section, build/lint/typecheck evidence |

Do not edit another agent's exclusive paths. Shared types: Backend publishes Zod in `lib/contracts.ts`; others import.

## Legacy surfaces (unused in primary UX)

- `inventory`, `stock_movements`, `RESTOCK`, `RECONCILE_STOCK`, low-stock dashboard tiles, stock history admin filters, queue `FINALIZE_INVOICE` stock deduction.
- Keep tables/RPCs; stop calling them from new UI and from `CREATE_DIRECT_BILL`.

## Migration safety

- Additive only: columns, widened CHECKs, new functions/grants.
- No DROP TABLE, TRUNCATE, DELETE of invoices/products/auth, no RLS disable, no go-live reset.
- Hosted apply requires: verified backup evidence + explicit user approval + `DATABASE_URL`.

## Acceptance examples

1. Rice ₹70/kg + "70 wale chawal aadha kilo" → 0.5 kg × 70 = ₹35.
2. Mix Dal ₹100/kg + "100 gram mix dal" → 0.1 kg × 100 = ₹10.
3. Surf Excel ₹10/pouch + "Do pouch 10 wala Surf Excel" → 2 × 10 = ₹20.
4. Double-tap Bill with same key → one invoice.
5. No stock fields on catalogue or worker bill screens; no stock_movements row for new direct bills.
