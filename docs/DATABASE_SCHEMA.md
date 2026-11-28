# Database schema

Apply [inventory foundation](../supabase/migrations/20261128000100_inventory_foundation.sql) before the billing migration. The schema targets Supabase PostgreSQL and uses `pg_trgm` in the `extensions` schema.

## Tables and ownership

| Tables | Relationship and ownership |
| --- | --- |
| `stores`, `profiles` | A profile links a Supabase Auth user to one store and one active staff role. |
| `products`, `product_aliases`, `inventory` | A store owns its SKUs. Each SKU has one inventory row and may have multiple aliases. |
| `stock_movements` | Each inventory change records the same-store product and actor, previous quantity, signed delta, resulting quantity, event type and reference UUID. |
| `orders`, `order_items`, `invoices`, `invoice_items` | Billing records contain same-store relationships, order versions and claims, and final prices and tax snapshots. See the [billing integration](BILLING_INTEGRATION.md) for the Phase 3 lifecycle and migration sequence. |
| `voice_requests` | Each row belongs to the actor and store. It holds request state and optional transcript and extraction. There is no recording field. |
| `audit_logs` | Store and actor are recorded for administrative and billing actions. |
| `private.operations` | The unique scope is store, actor and operation key. The row stores the operation name, normalized JSON representation of the submitted arguments, and result. |

## Product identity and units

SKU and optional barcode are unique per store after case, whitespace and Unicode normalization. The product identity combines normalized name, brand, variant, package measure and selling unit. Package comparisons use grams, milliliters or pieces. For example, a `500 g` package and a `0.5 kg` package with otherwise identical identity resolve to one SKU.

Prices are exact `numeric(14,2)`, GST rate is `numeric(5,2)`, package size is `numeric(18,6)` and stock is `numeric(18,3)`. A product can be sold as `pc`, `kg` or `l`. Selling by piece requires integer stock and movement quantities. Three `250 g` tubes sold by piece consume three pieces. An item sold by weight or volume uses kilograms or liters as its stock quantity.

Aliases can be labeled `hi`, `en`, `hinglish` or `local`. Different products may share aliases. `match_products` returns exact SKU, barcode, name or alias matches first and adds trigram candidates. The application requires explicit selection if the intended SKU is ambiguous.

## Inventory and transaction rules

- `register_product(p_key, p_product, p_opening_quantity)` is admin-only. Creation, initialization and `OPENING_STOCK` ledger insertion happen in one transaction. An existing normalized SKU returns current details and available actions without altering stock or prices.
- `restock(p_key, p_product_id, p_quantity)` adds a positive quantity. `reconcile_stock(p_key, p_product_id, p_quantity)` replaces stock with a nonnegative physical count and records the difference.
- `update_product_prices(p_key, p_product_id, p_prices)` updates approved price and tax fields and writes an audit log without opening an inventory movement.
- `put_product_alias(p_key, p_product_id, p_alias, p_language)` safely adds a same-store alias.
- Billing uses the private stock mutation in the same transaction as invoice creation. `SALE` takes a negative delta, and `REVERSAL` supports a positive quantity for a future authorized reversal workflow. Invoice and movement references prevent duplicate sale deductions.
- The stock function locks an active product before its inventory row and rejects negative results. For multi-product operations billing locks products and stock in stable product ID order.
- Mutation retries with an identical key and request return the recorded result. Reuse of the key for a different request is rejected. If the transaction rolls back, the operation record rolls back as well. Use a new UUID for every distinct confirmed operation.

## Authorization and setup

Provision the initial store, Supabase Auth accounts and corresponding profile rows through an authorized database operator session. The application obtains role and store from active profiles and uses an authenticated Supabase client. Anonymous clients have no access to these tables or RPCs. The authenticated role has scoped read permissions and no direct table mutation privileges. No client may change their own profile role.

Products are read via an explicit column list. Privileged product RPCs may return purchase prices to admins. Inventory and catalogue are store-scoped, disabled staff are denied, helpers cannot mutate inventory or pricing, and only admins can read stock and audit history. The billing migration restricts finalization to authorized roles.

## Phase 2 inventory workflows

Apply `20261128000300_inventory_workflows.sql` after billing. `admin_inventory` pages the store catalogue with opening and current quantities reflected through the inventory table, and exposes purchase prices only to admins. `match_inventory_products` ranks exact SKU and barcode ahead of name and alias matches, applies normalized brand, variant and package filters, and offers trigram candidates for explicit selection. `register_products_bulk` runs the whole batch in one transaction and replays the original result for the same key and payload. `update_product_identity` audits metadata corrections while preserving the SKU, package, selling unit and quantity. Register a separate SKU when introducing a different package size.
