# Billing integration

## Primary UX (stock-free pivot)

Workers at `/helper` build a local bill from the configured catalogue (voice or manual). There are no customer name/mobile/notes fields. Tapping **Bill** sends `CREATE_DIRECT_BILL` with an idempotency key and `{product_id, quantity}[]`. The server validates products, reloads catalogue prices, writes one immutable invoice (+ supporting completed order row), and records **no stock movements**. After success, show the digital invoice and **New Bill**.

Binding contract: `docs/STOCK_FREE_BILLING_PIVOT.md`.

Quantity rules: loose kg/l support up to three decimal places; countable `pc`/`pouch`/`packet` require integers. Spoken amounts normalize before add (e.g. 100 g on a ₹/kg SKU → 0.1 kg). Line amount = quantity × catalogue unit price with existing INR rounding and store tax settings.

## Legacy queue (compatibility)

Helpers previously saved drafts and submitted to a counter. Billers open `/billing` to claim and edit submitted orders. Supabase Realtime order events trigger a scoped refresh. Legacy `FINALIZE_INVOICE` still deducts stock; do not use it for the stock-free primary path.

## API

All writes use same-origin JSON `POST /api/operations` and an authenticated staff session. Send the original UUID and payload after an uncertain response.

| Operation | Fields | Result |
| --- | --- | --- |
| `SAVE_ORDER` | `key`, `orderId`, `expectedVersion`, `items`, `submit`, optional `customer` | `order_id`, `status`, `version` |
| `TRANSITION_ORDER` | `key`, `orderId`, `expectedVersion`, `action`, `reason` | `order_id`, `status`, `version` |
| `REVIEW_ORDER` | `orderId` | Current version, authoritative line prices and tax, stock availability, totals, price token |
| `FINALIZE_INVOICE` | `key`, `orderId`, `expectedVersion`, `priceToken` | Legacy queue invoice + stock deduction |
| `CREATE_DIRECT_BILL` | `key`, `items:[{product_id,quantity}]` | Stock-free digital invoice (`invoice_id`, totals) |
| `SET_STAFF_ACCESS` | `profileId`, `role`, `active` | Admin-only update of an existing helper or biller profile |

Use null for the order ID and version when creating a draft. Each item is `{product_id, quantity}`, with quantity as a positive decimal string. Drafts can be empty. Submission and claimed-order edits require at least one line. A transition takes `CLAIM`, `RELEASE`, or `CANCEL`. Send a reason only for cancellation and null for other actions.

## Database and deployment order

Apply migrations `20261128000400`, `20261128000500`, and `20261128000600` in order after the three existing migrations. Apply each in its own transaction so the new enum labels are committed before the lifecycle code uses them. The lifecycle is `DRAFT → SUBMITTED → PROCESSING → COMPLETED`. A release returns a processing order to the queue. Authorized users can cancel orders from permitted nonterminal states. Existing finalized orders migrate to `COMPLETED`.

**Direct bill:** PostgreSQL authorizes the staff member, shares catalogue rows, calculates exact decimal INR amounts from current catalogue prices, writes the invoice snapshot, and completes without reading or updating inventory. Retries with the same operation key return the same invoice.

**Legacy finalization:** locks order, catalogue and inventory, verifies price token, writes invoice and stock ledger together. Kept for historical orders only.

Configure `stores.contact` and `stores.prices_include_tax` for invoice presentation and tax treatment. Configured product tax rates drive line calculations. The default preserves existing tax-inclusive catalogue pricing. Open `/billing/invoices/<id>` to print the stored invoice in thermal or A4 format. Select the 80 mm roll in the printer settings for thermal printing. The invoice view is read-only.

For Phase 4, apply migrations `20261128000700` and `20261128000800` before serving the new application. Configure store identity, invoice text, time zone and default paper size at `/admin/settings`. These fields are saved with each new invoice so reprints retain the original details. `/admin/dashboard` uses the configured store time zone for daily totals.
