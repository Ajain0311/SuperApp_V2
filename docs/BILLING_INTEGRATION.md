# Phase 3 billing integration

## Confirm a customer order

1. Keep a separate basket for each customer. For voice entry, send `multipart/form-data` to `POST /api/voice/preview` with `audio`, `mode=CREATE_ORDER`, and optional `language` (`hi`, `en`, or `hinglish`, the default). Display the returned `data.transcript`, and pair each `data.extraction.items[i]` with `data.matches[i]`.
2. Treat `selectedProductId` as a suggestion. Require explicit selection when it is null, and let staff correct every selection and quantity. Use the same-origin JSON `POST /api/operations` with `{query}` for manual lookup, optionally including `brand`, `variant`, and both `package_size` and `package_unit`. If the spoken mode conflicts with `CREATE_ORDER`, have staff correct or remove those lines before confirming. Manual lookup remains available when voice fails.
3. Convert each confirmed line to `{product_id, quantity}`, using the matched SKU's selling unit. A quantity of three for a 250 g package sold as `pc` means three packages. Loose stock uses decimal kilograms or litres, with up to three decimal places. Confirm any unit conversion with staff and consolidate or reject duplicate SKU lines before submission. Quantities must be positive decimal strings and whole for `pc`. Keep prices and transcripts out of the mutation payload.
4. Send the complete basket of 1–100 lines to `POST /api/operations` as `{operation:"SAVE_ORDER",key,orderId,expectedVersion,items,submit}`. Use null for both ID and version on creation. With `submit:true`, the order appears in the billing queue. Use `data.order_id`, `data.status`, and `data.version` for follow-up actions. A helper can edit their own draft and view the status after submission.

## Keep the queue synchronized

Read `orders` under the authenticated Supabase session. For the biller, fetch `SUBMITTED` orders by `submitted_at` and fetch the selected order's items under the same session. Subscribe to `INSERT` and `UPDATE` on `public.orders`, filtered by the active profile's `store_id`. Refresh the queue and selected details after relevant events and when the subscription connects or reconnects. Filter status in the read query so updates to `FINALIZED` also refresh the queue. Remove subscriptions when users leave the workspace. [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)

The billing migration adds `orders` when the `supabase_realtime` publication exists and lists tables explicitly. Order item and invoice visibility follows the parent order's RLS. Helpers see their own orders, billers see submitted and finalized orders in their store, and admins can see orders in their store. Billers' profile reads are limited to their own profile. Use order IDs in the queue unless a scoped staff-name lookup is added. Verify the actual publication and event delivery during integration.

## Edit, finalize, and print

- Billers and admins edit submitted orders with `SAVE_ORDER` using the current version. `submit:false` preserves the submitted state. Keep edits local until staff confirm them.
- Send `{operation:"FINALIZE_INVOICE",key,orderId,expectedVersion}` with the latest order version. Use `data.invoice_id` and the returned decimal strings `subtotal`, `tax_total`, and `total`. The database verifies current catalogue prices, snapshots product and GST details, records stock deductions, and commits invoice and order changes together. It returns the same invoice if the order has already been finalized.
- Treat any pre-finalization total as an estimate. The order version tracks order changes. A catalogue price edit can change the amount calculated at finalization without changing that version.
- Reuse the same UUID and exact payload after an uncertain request outcome. An intentional new action requires a new UUID. The API returns `409 OPERATION_CONFLICT` for several cases, including stale versions and insufficient stock. Refresh order state after a conflict and require another review before a changed submission.
- Load the persisted invoice and its line items by invoice ID under the staff session. Build the print view from the snapshots and stored totals. Reprinting is a read-only action.

Phase 3 validation should cover simultaneous submissions from three helpers, cross-store isolation, queue refresh after reconnect, stale edits, duplicate finalization, insufficient-stock rollback, and printing the same stored invoice after catalogue changes.
