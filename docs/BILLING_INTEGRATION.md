# Phase 3 billing integration

Helpers create independent customer baskets at `/helper`. The workspace saves draft edits in the browser and can save them to the database. Each server order has a UUID and version. Voice preview and manual catalogue search add lines to the selected draft. Staff resolve ambiguous matches, review quantities, and submit the draft. Product quantities use the catalogue selling unit. For example, three pieces of a 250 g package means three packages. Loose quantities support up to three decimal places.

Billers open `/billing` to claim and edit submitted orders. Supabase Realtime order events trigger a scoped refresh. The queue also refreshes on subscription, browser reconnect, focus, and a 20-second interval. The server enforces the claimant and expected version on edits and finalization. Admins can release or cancel another biller's claim within their store.

## API

All writes use same-origin JSON `POST /api/operations` and an authenticated staff session. Send the original UUID and payload after an uncertain response.

| Operation | Fields | Result |
| --- | --- | --- |
| `SAVE_ORDER` | `key`, `orderId`, `expectedVersion`, `items`, `submit`, optional `customer` | `order_id`, `status`, `version` |
| `TRANSITION_ORDER` | `key`, `orderId`, `expectedVersion`, `action`, `reason` | `order_id`, `status`, `version` |
| `REVIEW_ORDER` | `orderId` | Current version, authoritative line prices and tax, stock availability, totals, price token |
| `FINALIZE_INVOICE` | `key`, `orderId`, `expectedVersion`, `priceToken` | `invoice_id`, `order_id`, `subtotal`, `tax_total`, `total` |
| `SET_STAFF_ACCESS` | `profileId`, `role`, `active` | Admin-only update of an existing helper or biller profile |

Use null for the order ID and version when creating a draft. Each item is `{product_id, quantity}`, with quantity as a positive decimal string. Drafts can be empty. Submission and claimed-order edits require at least one line. A transition takes `CLAIM`, `RELEASE`, or `CANCEL`. Send a reason only for cancellation and null for other actions.

## Database and deployment order

Apply migrations `20261128000400`, `20261128000500`, and `20261128000600` in order after the three existing migrations. Apply each in its own transaction so the new enum labels are committed before the lifecycle code uses them. The lifecycle is `DRAFT → SUBMITTED → PROCESSING → COMPLETED`. A release returns a processing order to the queue. Authorized users can cancel orders from permitted nonterminal states. Existing finalized orders migrate to `COMPLETED`.

Stock is informational until finalization. PostgreSQL locks the order, catalogue and inventory rows, verifies the reviewed price token, calculates exact decimal INR amounts, writes the invoice and stock ledger, and completes the order in one transaction. If catalogue values change, fetch a new review and confirm it before sending a new finalization request. If concurrent finalization uses the remaining stock, refresh the order and adjust its lines. A completed order has one invoice, and finalization retries return that invoice.

Configure `stores.contact` and `stores.prices_include_tax` for invoice presentation and tax treatment. Configured product tax rates drive line calculations. The default preserves existing tax-inclusive catalogue pricing. Open `/billing/invoices/<id>` to print the stored invoice in thermal or A4 format. Select the 80 mm roll in the printer settings for thermal printing. The invoice view is read-only.

For Phase 4, apply migrations `20261128000700` and `20261128000800` before serving the new application. Configure store identity, invoice text, time zone and default paper size at `/admin/settings`. These fields are saved with each new invoice so reprints retain the original details. `/admin/dashboard` uses the configured store time zone for daily totals.
