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
| `{operation:"UPSERT_CATALOGUE_PRODUCT",key,product,productId?,aliases?,active?}` | Admin | `upsert_catalogue_product`, create/update catalogue row without stock management |
| `{operation:"CREATE_DIRECT_BILL",key,items:[{product_id,quantity}]}` | Helper, biller, or admin | `create_direct_bill`, idempotent digital invoice from catalogue prices (no stock checks or stock movements) |

**Primary path (stock-free pivot):** `UPSERT_CATALOGUE_PRODUCT` and `CREATE_DIRECT_BILL`. Binding details: `docs/STOCK_FREE_BILLING_PIVOT.md`.

Catalogue product input: `name`, `brand`, `category`, optional `subcategory`, `variant`, `selling_price`, `selling_unit` (`pc`\|`kg`\|`l`\|`pouch`\|`packet`), optional `package_size`/`package_unit`, optional aliases, optional `active`. Server defaults `mrp` to selling price and `purchase_price` to 0 when omitted. Omit `sku_code` to auto-generate.

Legacy product registration still accepts `openingQuantity` and full pricing fields for compatibility. Legacy package units include g, kg, ml, l, pc; selling units now also allow pouch and packet. Each bill/order item is `{product_id,quantity}`.

Common responses include 400 invalid input, 401 staff session required, 403 forbidden, 404 missing resource, 409 conflict and 503 missing Supabase configuration. A client cannot override invoice amounts or catalogue prices.

**Direct bill:** one operation key → at most one invoice. Server reloads catalogue prices, snapshots line identity and amounts, applies store tax settings, and writes no stock movements.

Legacy order lifecycle (draft → submitted → finalized with stock deduction on `FINALIZE_INVOICE`) remains for historical compatibility and is not the primary worker UX.

## Read and preview endpoints

- `GET /api/admin/inventory?q=&category=&lowStock=false&page=1` returns admin-only products, categories, recent movements and pagination metadata. Low stock means five or fewer selling units.
- `POST /api/voice/preview` accepts multipart `audio`, `mode`, and `language` (`hi`, `en`, or `hinglish`). Standard modes return a transcript, validated extraction and candidate arrays; `DICTATE_FIELD` returns `{data:{transcript}}` for single-field dictation. All staff may preview customer orders and dictate fields. Inventory modes require admin. The endpoint never mutates data. Provider errors can include a transcript and the `Retry-After` header.
