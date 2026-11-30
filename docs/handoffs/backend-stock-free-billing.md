# Backend handoff — stock-free catalogue + direct bill

**Agent:** superapp-backend  
**Base:** `dc610f8`  
**Pivot:** `docs/STOCK_FREE_BILLING_PIVOT.md`

## Files created / modified

| Path | Change |
| --- | --- |
| `lib/contracts.ts` | Extended `packageUnit` / `sellingUnit` with `pouch` \| `packet`; added `catalogueProductInput`; added `UPSERT_CATALOGUE_PRODUCT` and `CREATE_DIRECT_BILL` to `mutation` |
| `lib/catalogue-ops.ts` | **New.** Defaults + package/selling unit coherence; builds RPC product payload (`mrp = selling_price`, `purchase_price = "0"`, `package_size` default `"1"`) |
| `app/api/operations/route.ts` | Role map + RPC wiring for new ops; legacy register/restock/finalize unchanged; direct bill has no stock checks in API layer |
| `app/api/admin/inventory/route.ts` | Catalogue RPC still required; `stock_movements` failure softens to `movements: []` so listing works when stock history is unused |

Not edited (out of ownership): `supabase/migrations/**`, helper UI, voice-contract, `PROJECT_MEMORY.md`, `docs/API_CONTRACT.md`.

## Operation schemas

### Units

- `sellingUnit`: `pc` \| `kg` \| `l` \| `pouch` \| `packet`
- `packageUnit`: `g` \| `kg` \| `ml` \| `l` \| `pc` \| `pouch` \| `packet`
- Coherence (API): kg↔g/kg, l↔ml/l, pc↔pc, pouch↔pouch, packet↔packet

### `UPSERT_CATALOGUE_PRODUCT`

```json
{
  "operation": "UPSERT_CATALOGUE_PRODUCT",
  "key": "<uuid>",
  "product": {
    "name": "string",
    "category": "string",
    "selling_price": "12.50",
    "selling_unit": "kg|l|pc|pouch|packet",
    "brand": "optional",
    "subcategory": "optional",
    "variant": "optional",
    "package_size": "optional decimal",
    "package_unit": "optional",
    "aliases": [{ "alias": "string", "language": "hi|en|hinglish|local" }],
    "active": true
  }
}
```

No `openingQuantity`. Server fills: `brand/subcategory/variant` → `""`, `package_size` → `"1"`, `package_unit` → selling-unit family default, `mrp` → `selling_price`, `purchase_price` → `"0"`, `aliases` → `[]`, `active` → `true`.

**RPC:** `upsert_catalogue_product(p_key uuid, p_product jsonb)`

### `CREATE_DIRECT_BILL`

```json
{
  "operation": "CREATE_DIRECT_BILL",
  "key": "<uuid>",
  "items": [{ "product_id": "<uuid>", "quantity": "<positive decimal>" }]
}
```

1–100 items. Client prices ignored (DB reloads catalogue). API layer performs **no** stock availability checks.

**RPC:** `create_direct_bill(p_key uuid, p_items jsonb)`  
Expected success shape (per pivot): `{ invoice_id, order_id, subtotal, tax_total, total }` (decimal strings).

### Legacy (preserved)

`REGISTER_PRODUCT`, `BULK_REGISTER_PRODUCTS`, `RESTOCK`, `RECONCILE_STOCK`, `FINALIZE_INVOICE`, order lifecycle ops — still wired; not used by the primary stock-free UX.

## Auth matrix

| Operation | ADMIN | BILLER | HELPER |
| --- | --- | --- | --- |
| `UPSERT_CATALOGUE_PRODUCT` | yes | no | no |
| `CREATE_DIRECT_BILL` | yes | yes | yes |
| `REGISTER_PRODUCT` / bulk / restock / reconcile / price / identity / alias / staff | yes | no | no |
| `SAVE_ORDER` / `TRANSITION_ORDER` | yes | yes | yes (helper cancel-only on transition) |
| `REVIEW_ORDER` / `FINALIZE_INVOICE` | yes | yes | no |
| `GET /api/admin/inventory` | yes | no | no |

Store isolation remains via authenticated staff session + existing RPC/RLS (Database).

## Decisions

1. Operation name `UPSERT_CATALOGUE_PRODUCT` (not `UPSERT_PRODUCT`) for clarity vs legacy register.
2. Inventory-style `p_key` for both new RPCs (aligned with `register_product`); Database may alias `p_operation_key` if preferred — coordinate if SQL uses different names.
3. Direct-bill conflict message mapping is best-effort (`product_not_found`, `product_inactive`, `invalid_quantity`); Database should raise stable messages or SQLSTATE for production mapping.
4. Admin catalogue GET still uses `admin_inventory_filtered`; only movements are soft-failed.

## Blockers

1. **Hosted migration not applied** — `upsert_catalogue_product` and `create_direct_bill` do not exist until Database ships `supabase/migrations/20261130001000_stock_free_billing.sql` (and CHECKs for `pouch`/`packet`, nullable `subcategory`). API is wired ahead of SQL.
2. **Unit CHECKs on hosted DB** still reject `pouch`/`packet` until migration widens constraints; Zod already accepts them.
3. **Typecheck not executed here** — local `node_modules` lacks `typescript`/`tsc` binary; QA should run `npm run typecheck` after install.
4. Architect owns `docs/API_CONTRACT.md` update to document the two new operations.

## Recommended next steps

1. Database: additive migration + grants for `upsert_catalogue_product` / `create_direct_bill` matching arg names above; no `change_stock` on direct bill.
2. Frontend / Billing: call new ops; stop primary UX dependence on opening qty / finalize stock path.
3. Architect: sync `API_CONTRACT.md` + PROJECT_MEMORY from this handoff.
4. QA: contract fixtures for pouch/packet, idempotent direct bill, ADMIN-only upsert, HELPER direct bill.
