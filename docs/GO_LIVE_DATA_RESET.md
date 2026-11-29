# SuperApp V2 — Controlled Go-Live Data Reset Procedure

> **CRITICAL:** This is an **operator-only** administrative SQL procedure for transitioning the single hosted database (`gtecmwdczbktpzmtyezr`) from pre-launch testing to live supermarket operations with **zero application code changes**.
> - **DO NOT** run this in production without a verified recoverable backup and explicit owner approval.
> - **DO NOT** expose a reset button or cleanup endpoint in the application.

---

## 1. Prerequisites & Backup Requirements

1. Obtain explicit written/recorded approval from the store owner.
2. Verify Supabase physical backup / `pg_dump` export exists and has been restore-tested into an isolated database.
3. Confirm all staff have signed out and no billing session is active.
4. Confirm `supabase/migrations/` (`000100` through `000900`) are applied and verified.

---

## 2. Cleanup Scope vs Preserved Infrastructure

### Records Cleared (Test Business Data)
1. `public.invoice_items` (FK -> `invoices`, `products`)
2. `public.invoices` (FK -> `orders`, `stores`, `profiles`)
3. `public.stock_movements` (FK -> `products`, `stores`, `profiles`)
4. `public.order_items` (FK -> `orders`, `products`)
5. `public.orders` (FK -> `stores`, `profiles`)
6. `public.product_aliases` (FK -> `products`, `stores`)
7. `public.inventory` (FK -> `products`, `stores`)
8. `public.products` (FK -> `stores`)
9. `private.operations` (idempotency log)
10. `public.audit_logs` (test-period audit entries only — preserve if regulatory retention requires)

### Preserved Infrastructure & System Records
- Database schema, applied migration history (`supabase_migrations.schema_migrations`), RLS policies, `SECURITY DEFINER` functions, triggers, and indexes.
- `public.stores` (store configuration, timezone, tax mode, print format).
- `public.profiles` and `auth.users` (authorized staff accounts — dummy credentials rotated separately).

---

## 3. Reviewed Transactional Cleanup SQL (Single Store)

Run as an authorized database operator inside a single transaction (`BEGIN; ... COMMIT;`), replacing `<STORE_UUID>` with the target store ID:

```sql
BEGIN;

-- 1. Invoice line items & invoices
DELETE FROM public.invoice_items ii
USING public.invoices inv
WHERE ii.invoice_id = inv.id AND inv.store_id = '<STORE_UUID>';

DELETE FROM public.invoices
WHERE store_id = '<STORE_UUID>';

-- 2. Stock movements
DELETE FROM public.stock_movements
WHERE store_id = '<STORE_UUID>';

-- 3. Order items & orders
DELETE FROM public.order_items oi
USING public.orders o
WHERE oi.order_id = o.id AND o.store_id = '<STORE_UUID>';

DELETE FROM public.orders
WHERE store_id = '<STORE_UUID>';

-- 4. Product aliases, inventory & products
DELETE FROM public.product_aliases
WHERE store_id = '<STORE_UUID>';

DELETE FROM public.inventory
WHERE store_id = '<STORE_UUID>';

DELETE FROM public.products
WHERE store_id = '<STORE_UUID>';

-- 5. Idempotency log & test-period audit logs
DELETE FROM private.operations
WHERE store_id = '<STORE_UUID>';

DELETE FROM public.audit_logs
WHERE store_id = '<STORE_UUID>';

COMMIT;
```

---

## 4. Rollback Procedure

If any verification check fails immediately after cleanup:
1. Restore from the pre-cleanup `pg_dump` / Supabase backup taken in Section 1.
2. Verify row counts on `public.stores`, `public.profiles`, `public.products`, and `public.invoices`.

---

## 5. Empty Database Verification (Post-Cleanup)

Run read-only checks to confirm:
- `products`, `product_aliases`, `inventory`, `stock_movements`, `orders`, `order_items`, `invoices`, `invoice_items`, and `private.operations` all have `0` rows for `<STORE_UUID>`.
- `stores` and `profiles` remain intact.
- Open the live app (`https://martproductfortest.vercel.app/`): `/admin`, `/admin/dashboard`, `/billing`, and `/helper` load cleanly with empty states and zero errors.

---

## 6. Staff Credential Rotation

Before live launch:
1. Rotate passwords or disable/delete any temporary testing staff accounts (`{username}@superapp.local` such as `owner`, `billing`, `helper1`–`helper3`) in Supabase Auth and `public.profiles` (`active = false` via `/admin/staff`).
2. Provision real owner, biller, and helper accounts (`{username}@superapp.local` or email) with strong unique passwords.
3. Verify each real staff member can sign in at `/login` and only sees their authorized role routes.

---

## 7. First-Day Business Setup Checklist

1. Sign in as `ADMIN` -> open `/admin/settings` -> confirm Store Name, Contact, Address, GSTIN (if applicable), Tax Mode (`prices_include_tax`), Timezone (`Asia/Kolkata`), and Default Print Format (`80mm` or `A4`).
2. Register real supermarket products via `/admin` (voice or manual).
3. Add opening stock using **Add stock** (or **Reconcile stock**).
4. Have a `HELPER` create a test customer order on mobile, send to billing, and have a `BILLER` claim, finalize, and print an invoice to verify end-to-end readiness.
