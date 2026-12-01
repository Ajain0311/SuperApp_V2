# Fix Helper Bill (“result is unknown”)

## Cause

Helper **Bill** calls `CREATE_DIRECT_BILL` → Postgres RPC `create_direct_bill`.
Hosted Supabase (`gtecmwdczbktpzmtyezr`) did not have this function yet, so the API returned a 500 and the UI asked you to retry.

## Fix (SQL Editor — no password share needed)

1. Open [Supabase Dashboard](https://supabase.com/dashboard/project/gtecmwdczbktpzmtyezr) → **SQL** → **New query**
2. Open repo file `docs/ops/APPLY_STOCK_FREE_BILLING_HOSTED.sql`
3. Paste the **entire** file into the editor → **Run**
4. Verify:

```sql
select proname
from pg_proc
where proname in ('create_direct_bill', 'upsert_catalogue_product');
```

You should see both names.

5. On https://martproductfortest.vercel.app/ helper: add an item → **Bill** again.

## After apply

Bills create a completed invoice with **no stock deduction**.
