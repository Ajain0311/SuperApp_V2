# Database handoff — stock-free billing

**Agent:** superapp-database  
**Base commit:** `dc610f8`  
**Hosted migration:** NOT applied (blocked — no verified backup / no `DATABASE_URL`)

## Files changed

| Path | Action |
| --- | --- |
| `supabase/migrations/20261130001000_stock_free_billing.sql` | CREATE |
| `docs/DATABASE_SCHEMA.md` | UPDATE |
| `tests/isolated-migrations.mjs` | UPDATE (assert migration + `create_direct_bill` zero movements) |
| `docs/handoffs/database-stock-free-billing.md` | CREATE |

No edits to `app/`, `lib/`, or `PROJECT_MEMORY.md`.

## RPC signatures

```sql
public.upsert_catalogue_product(
  p_operation_key uuid,
  p_product jsonb,
  p_product_id uuid default null
) returns jsonb
-- ADMIN; operation UPSERT_CATALOGUE_PRODUCT
-- p_product: name, category, selling_unit, selling_price required;
--   optional brand, subcategory, variant, package_size, package_unit,
--   sku_code, mrp, purchase_price, gst_rate, gst_code, barcode, active, aliases[]
-- Insert: auto SKU, mrp:=selling_price when omitted, purchase_price:=0,
--   inventory qty 0 (no stock_movements). Identity conflict updates catalogue fields.
-- Returns: { created, product }

public.create_direct_bill(
  p_operation_key uuid,
  p_items jsonb  -- [{ product_id, quantity }, ...] 1..100 distinct
) returns jsonb
-- HELPER|BILLER|ADMIN; operation CREATE_DIRECT_BILL
-- Creates COMPLETED order + order_items + invoice + invoice_items
-- Uses private.billing_line_amounts / store prices_include_tax
-- NEVER inventory availability check; NEVER private.change_stock
-- Returns: { invoice_id, order_id, subtotal, tax_total, total } (amounts as text)

public.admin_catalogue_filtered(
  p_query text default '',
  p_category text default null,
  p_subcategory text default null,
  p_offset integer default 0,
  p_limit integer default 50,
  p_brand text default null,
  p_active_only boolean default null
) returns jsonb
-- ADMIN; includes subcategory + subcategories facet;
-- quantity/low_stock retained as legacy payload fields only
```

Grants: `execute` to `authenticated`; revoked from `public`/`anon`.

## Schema decisions

- Additive only: column, widened CHECKs, regenerated normalized package columns, new functions.
- `pouch`/`packet` countable like `pc` via `private.is_countable_unit`.
- Legacy `finalize_invoice` stock deduction left intact; documented as LEGACY.
- `match_inventory_products` allow-list widened for pouch/packet package filters.

## PGlite results

Command: `node tests/isolated-migrations.mjs`  
Result: **PASS**

```
Applied 10 migrations and verified isolated invoice idempotency, stock deduction, and stock-free direct billing.
```

Additional probe covered: catalogue upsert with `pouch`, `create_direct_bill` total ₹20 for qty 2 × ₹10, idempotent replay, **zero** `stock_movements` for invoice reference, inventory remains `0.000`, fractional pouch qty rejected.

## Blockers

- Hosted Supabase apply blocked until operator verifies recoverable backup and supplies `DATABASE_URL`.
- Backend must wire `CREATE_DIRECT_BILL` / `UPSERT_CATALOGUE_PRODUCT` into `lib/contracts.ts` and `/api/operations`.
- Frontend / voice / billing agents own UI and client call sites; DB RPCs are ready for integration against local PGlite or post-approval hosted apply.

## Proposed PROJECT_MEMORY bullets (architect)

- Migration `20261130001000_stock_free_billing.sql` adds stock-free catalogue billing: `products.subcategory`, `pouch`/`packet` units, `upsert_catalogue_product`, `create_direct_bill`, `admin_catalogue_filtered`. Verified in isolated PGlite only; hosted not applied.
- Primary bill path is `create_direct_bill` (no stock lock / no `change_stock`). `inventory` / `stock_movements` / queue `finalize_invoice` stock deduction are LEGACY for primary UX.
- Catalogue upsert inserts inventory qty `0` for FK compatibility; defaults `mrp = selling_price`, `purchase_price = 0`, auto SKU when omitted.
