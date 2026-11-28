# API contract

Send `POST /api/operations` with an active Supabase staff session and `Content-Type: application/json`. Successful responses are `{data}`. Errors are `{error:{code}}` without internal database details. Numeric inputs for quantities, package sizes and money are decimal strings. Send UUIDs for product IDs, order IDs and operation keys. Retry the same operation with the same key and payload. Use a new key for each separately confirmed action.

| Request | Role | Database operation |
| --- | --- | --- |
| `{query}` | Any staff | `match_products`, candidates for manual selection |
| `{operation:"REGISTER_PRODUCT",key,product,openingQuantity}` | Admin | `register_product`, returns created flag, product and quantity |
| `{operation:"RESTOCK",key,productId,quantity}` | Admin | `restock`, adds quantity |
| `{operation:"RECONCILE_STOCK",key,productId,quantity}` | Admin | `reconcile_stock`, sets confirmed physical quantity |
| `{operation:"UPDATE_PRICE",key,productId,prices}` | Admin | `update_product_prices`, changes pricing only |
| `{operation:"PUT_PRODUCT_ALIAS",key,productId,alias,language}` | Admin | `put_product_alias`, records a product synonym |
| `{operation:"SAVE_ORDER",key,orderId,expectedVersion,items,submit}` | Staff, subject to ownership and order state | `save_order`, returns order ID, state and version |
| `{operation:"FINALIZE_INVOICE",key,orderId,expectedVersion}` | Admin or biller | `finalize_invoice`, returns invoice and totals |

Product input contains `sku_code`, `name`, `brand`, `category`, `variant`, `package_size`, `package_unit`, `selling_unit`, optional nullable `barcode`, and the pricing fields `mrp`, `selling_price`, `purchase_price`, optional `gst_rate` and optional nullable `gst_code`. A price update can supply any nonempty subset of the pricing fields. Package units are g, kg, ml, l and pc. Selling units are pc, kg and l. Each order item is `{product_id,quantity}`. For a new order, set `orderId` and `expectedVersion` to null. Subsequent updates use the last observed version.

Common responses include 400 invalid input, 401 staff session required, 403 forbidden, 404 missing resource, 409 conflict and 503 missing Supabase configuration. For a stale version, reload the order before resubmitting. A client cannot override invoice amounts or inventory rules.

Order lifecycle is draft → submitted → finalized. Helpers can prepare and submit their own orders. Billers and admins can edit submitted orders and finalize them. Finalization snapshots database pricing and tax, validates quantities and commits one invoice and stock deduction per order.
