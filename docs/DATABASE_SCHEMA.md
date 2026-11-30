# Database schema

Apply [inventory foundation](../supabase/migrations/20261128000100_inventory_foundation.sql) before the billing migration. The schema targets Supabase PostgreSQL and uses `pg_trgm` in the `extensions` schema.

## Tables and ownership

| Tables | Relationship and ownership |
| --- | --- |
| `stores`, `profiles` | A profile links a Supabase Auth user to one store and one active staff role. |
| `products`, `product_aliases` | A store owns its SKUs. Each SKU may have multiple aliases. `products.subcategory` is optional taxonomy (`text not null default ''`). Catalogue upsert still inserts a zero-qty `inventory` row for FK compatibility. |
| `inventory`, `stock_movements` | **LEGACY for primary UX.** Kept for FK compatibility and historical ledger. Stock-free billing does not require meaningful quantities and does not write `stock_movements` on the direct-bill path. |
| `orders`, `order_items`, `invoices`, `invoice_items` | Billing records contain same-store relationships, order versions and claims, and final prices and tax snapshots. See the [billing integration](BILLING_INTEGRATION.md) for the Phase 3 lifecycle and migration sequence. |
| `voice_requests` | Each row belongs to the actor and store. It holds request state and optional transcript and extraction. There is no recording field. |
| `audit_logs` | Store and actor are recorded for administrative and billing actions. |
| `private.operations` | The unique scope is store, actor and operation key. The row stores the operation name, normalized JSON representation of the submitted arguments, and result. |

## Product identity and units

SKU and optional barcode are unique per store after case, whitespace and Unicode normalization. The product identity combines normalized name, brand, variant, package measure and selling unit. Package comparisons use grams, milliliters or pieces. For example, a `500 g` package and a `0.5 kg` package with otherwise identical identity resolve to one SKU.

Prices are exact `numeric(14,2)`, GST rate is `numeric(5,2)`, package size is `numeric(18,6)` and stock is `numeric(18,3)`. A product can be sold as `pc`, `kg`, `l`, `pouch`, or `packet`. Countable selling units (`pc`, `pouch`, `packet`) require integer bill quantities and integer package sizes when `package_unit` is also countable. `pouch` / `packet` normalize like `pc` in `normalized_package_unit`. Three `250 g` tubes sold by piece consume three pieces on the legacy stock path. An item sold by weight or volume uses kilograms or liters as its quantity base.

Aliases can be labeled `hi`, `en`, `hinglish` or `local`. Different products may share aliases. `match_products` returns exact SKU, barcode, name or alias matches first and adds trigram candidates. The application requires explicit selection if the intended SKU is ambiguous.

## Inventory and transaction rules

- `register_product(p_key, p_product, p_opening_quantity)` is admin-only. Creation, initialization and `OPENING_STOCK` ledger insertion happen in one transaction. An existing normalized SKU returns current details and available actions without altering stock or prices.
- `restock(p_key, p_product_id, p_quantity)` adds a positive quantity. `reconcile_stock(p_key, p_product_id, p_quantity)` replaces stock with a nonnegative physical count and records the difference.
- `update_product_prices(p_key, p_product_id, p_prices)` updates approved price and tax fields and writes an audit log without opening an inventory movement.
- `put_product_alias(p_key, p_product_id, p_alias, p_language)` safely adds a same-store alias.
- **LEGACY:** Queue `finalize_invoice` still uses the private stock mutation in the same transaction as invoice creation. `SALE` takes a negative delta, and `REVERSAL` supports a positive quantity for a future authorized reversal workflow. Invoice and movement references prevent duplicate sale deductions.
- **LEGACY:** The stock function locks an active product before its inventory row and rejects negative results. For multi-product queue finalization, billing locks products and stock in stable product ID order.
- Mutation retries with an identical key and request return the recorded result. Reuse of the key for a different request is rejected. If the transaction rolls back, the operation record rolls back as well. Use a new UUID for every distinct confirmed operation.

## Authorization and setup

Provision the initial store, Supabase Auth accounts and corresponding profile rows through an authorized database operator session. The application obtains role and store from active profiles and uses an authenticated Supabase client. Anonymous clients have no access to these tables or RPCs. The authenticated role has scoped read permissions and no direct table mutation privileges. No client may change their own profile role.

Products are read via an explicit column list. Privileged product RPCs may return purchase prices to admins. Inventory and catalogue are store-scoped, disabled staff are denied, helpers cannot mutate inventory or pricing, and only admins can read stock and audit history. The billing migration restricts finalization to authorized roles.

## Phase 2 inventory workflows

Apply `20261128000300_inventory_workflows.sql` after billing. `admin_inventory` pages the store catalogue with opening and current quantities reflected through the inventory table, and exposes purchase prices only to admins. `match_inventory_products` ranks exact SKU and barcode ahead of name and alias matches, applies normalized brand, variant and package filters (including `pouch` / `packet`), and offers trigram candidates for explicit selection. `register_products_bulk` runs the whole batch in one transaction and replays the original result for the same key and payload. `update_product_identity` audits metadata corrections while preserving the SKU, package, selling unit and quantity. Register a separate SKU when introducing a different package size.

## Stock-free catalogue billing (`20261130001000_stock_free_billing.sql`)

Binding product contract: [STOCK_FREE_BILLING_PIVOT.md](STOCK_FREE_BILLING_PIVOT.md). Hosted apply is blocked until a verified backup and operator `DATABASE_URL` are available; verify locally with PGlite only.

### Schema additions

- `products.subcategory text not null default ''` (authenticated column grant added).
- Widened `package_unit` / `selling_unit` CHECKs to include `pouch` and `packet`.
- Regenerated `normalized_package_size` / `normalized_package_unit` so countable package units map to `pc`.
- Consistency CHECKs: countable package sizes are integers; `pouch` / `packet` selling units behave like `pc` for package-family rules.

### New / updated RPCs

| RPC | Auth | Behavior |
| --- | --- | --- |
| `upsert_catalogue_product(p_operation_key uuid, p_product jsonb, p_product_id uuid default null)` | ADMIN | Idempotent catalogue create/update. Auto-generates `sku_code` when omitted. Defaults `mrp = selling_price`, `purchase_price = 0`, `package_size = 1`, `package_unit` from selling unit when omitted. Inserts `inventory` row at quantity `0` (no stock movement). Supports optional `aliases` array. |
| `create_direct_bill(p_operation_key uuid, p_items jsonb)` | HELPER \| BILLER \| ADMIN | Idempotent Bill → digital invoice. Validates 1–100 distinct active store products and integer qty for countable units. Inserts `orders` as terminal `COMPLETED`, `order_items`, `invoices`, `invoice_items` with catalogue price/tax snapshots via `private.billing_line_amounts`. **Never** checks inventory availability and **never** calls `private.change_stock`. Returns `{ invoice_id, order_id, subtotal, tax_total, total }`. |
| `admin_catalogue_filtered(p_query, p_category, p_subcategory, p_offset, p_limit, p_brand, p_active_only)` | ADMIN | Catalogue page for the new UI. Returns `subcategory` and subcategory facets. `quantity` / `low_stock` remain in the payload as **legacy** fields only. |

Execute is granted to `authenticated` and revoked from `public` / `anon`, matching other staff RPCs. `private.is_countable_unit(text)` centralizes `pc` / `pouch` / `packet` rules for the new path and legacy `private.change_stock`.

### Legacy surfaces (unused by primary UX)

- `inventory` quantity semantics, `stock_movements`, `restock`, `reconcile_stock`, low-stock dashboard filters, and stock deduction inside `finalize_invoice` remain in the schema for historical queue billing and must not be called from the stock-free Bill path.
