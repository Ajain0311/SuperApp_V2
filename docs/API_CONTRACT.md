# API contract

Send `POST /api/operations` with an active Supabase staff session and `Content-Type: application/json`. Successful responses are `{data}`. Errors are `{error:{code}}` without internal database details. Numeric inputs for quantities, package sizes and money are decimal strings. Send UUIDs for product IDs, order IDs and operation keys. Retry the same operation with the same key and payload. Use a new key for each separately confirmed action.

| Request | Role | Database operation |
| --- | --- | --- |
| `{query,brand?,variant?,package_size?,package_unit?}` | Any staff | `match_inventory_products`, ranked candidates for manual selection |
| `{operation:"REGISTER_PRODUCT",key,product,openingQuantity}` | Admin | `register_product`, returns created flag, product and quantity |
| `{operation:"BULK_REGISTER_PRODUCTS",key,items:[{product,openingQuantity}]}` | Admin | `register_products_bulk`, commits all valid items atomically and returns per-item results |
| `{operation:"RESTOCK",key,productId,quantity}` | Admin | `restock`, adds quantity |
| `{operation:"RECONCILE_STOCK",key,productId,quantity}` | Admin | `reconcile_stock`, sets confirmed physical quantity |
| `{operation:"UPDATE_PRICE",key,productId,prices}` | Admin | `update_product_prices`, changes pricing only |
| `{operation:"PUT_PRODUCT_ALIAS",key,productId,alias,language}` | Admin | `put_product_alias`, records a product synonym |
| `{operation:"UPDATE_PRODUCT_IDENTITY",key,productId,identity}` | Admin | `update_product_identity`, edits supported labels and barcode without changing SKU or stock |
| `{operation:"SAVE_ORDER",key,orderId,expectedVersion,items,submit,customer?}` | Staff, subject to ownership and order state | `save_order`, returns order ID, state and version |
| `{operation:"TRANSITION_ORDER",key,orderId,expectedVersion,action,reason}` | Staff, subject to role, ownership, and order state | `transition_order`, returns order ID, state and version |
| `{operation:"REVIEW_ORDER",orderId}` | Admin or biller | `review_order`, returns current line prices, taxes, stock, version, and price token |
| `{operation:"FINALIZE_INVOICE",key,orderId,expectedVersion,priceToken}` | Admin or biller holding the claim, or authorized replay | `finalize_invoice`, returns invoice and totals |
| `{operation:"SET_STAFF_ACCESS",profileId,role,active}` | Admin | `set_staff_access`, updates access for a same-store helper or biller profile |

Product input contains `name`, `brand`, `category`, `variant`, `package_size`, `package_unit`, `selling_unit`, optional nullable `barcode`, and the pricing fields `mrp`, `selling_price`, `purchase_price`, optional `gst_rate` and optional nullable `gst_code`. Omit `sku_code` to generate a stable SKU on the backend. A price update can supply any nonempty subset of the pricing fields. Package units are g, kg, ml, l and pc. Selling units are pc, kg and l. Each order item is `{product_id,quantity}`. For a new order, set `orderId` and `expectedVersion` to null. Subsequent updates use the last observed version.

Common responses include 400 invalid input, 401 staff session required, 403 forbidden, 404 missing resource, 409 conflict and 503 missing Supabase configuration. For a stale version, reload the order before resubmitting. A client cannot override invoice amounts or inventory rules.

Order lifecycle is draft → submitted → finalized. Helpers can prepare and submit their own orders. Billers and admins can edit submitted orders and finalize them. Finalization snapshots database pricing and tax, validates quantities and commits one invoice and stock deduction per order.

## Read and preview endpoints

- `GET /api/admin/inventory?q=&category=&lowStock=false&page=1` returns admin-only products, categories, recent movements and pagination metadata. Low stock means five or fewer selling units.
- `POST /api/voice/preview` accepts multipart `audio`, `mode`, and `language` (`hi`, `en`, or `hinglish`). Standard modes return a transcript, validated extraction and candidate arrays; `DICTATE_FIELD` returns `{data:{transcript}}` for single-field dictation. All staff may preview customer orders and dictate fields. Inventory modes require admin. The endpoint never mutates data. Provider errors can include a transcript and the `Retry-After` header.
