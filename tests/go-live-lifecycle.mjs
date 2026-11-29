import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const migrationsDir = join(process.cwd(), "supabase", "migrations");
const migrationFiles = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();

const db = await PGlite.create({ extensions: { pg_trgm } });

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create publication supabase_realtime;
  `);

  // 1. Apply all migrations
  for (const file of migrationFiles) {
    await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  }

  // 2. Configure store and authorized staff (ADMIN, HELPER, BILLER)
  const storeId = "10000000-0000-4000-8000-000000000001";
  const adminId = "20000000-0000-4000-8000-000000000001";
  const helperId = "20000000-0000-4000-8000-000000000002";
  const billerId = "20000000-0000-4000-8000-000000000003";

  await db.query(`insert into auth.users (id) values ($1), ($2), ($3)`, [adminId, helperId, billerId]);
  await db.query(`insert into public.stores (id, name, timezone) values ($1, 'Test Mart', 'Asia/Kolkata')`, [storeId]);
  await db.query(
    `insert into public.profiles (id, store_id, role, display_name, active)
     values ($1, $4, 'ADMIN', 'Owner', true), ($2, $4, 'HELPER', 'Helper 1', true), ($3, $4, 'BILLER', 'Biller 1', true)`,
    [adminId, helperId, billerId, storeId],
  );

  const asUser = async (userId, fn) => {
    await db.exec("begin");
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
      await db.exec("set local role authenticated");
      const out = await fn();
      await db.exec("commit");
      return out;
    } catch (err) {
      await db.exec("rollback");
      throw err;
    }
  };

  // 3-4. Create test product & opening stock
  const reg = await asUser(adminId, async () =>
    (await db.query(
      `select public.register_product($1::uuid, $2::jsonb, 10) as res`,
      ["30000000-0000-4000-8000-000000000001", JSON.stringify({
        sku_code: "TEST-ATTA-5KG",
        name: "Test Atta",
        brand: "TestBrand",
        variant: "Whole Wheat",
        package_size: 5,
        package_unit: "kg",
        selling_unit: "pc",
        mrp: 250,
        selling_price: 240,
        purchase_price: 210,
        gst_rate: 5,
        category: "Staples",
      })],
    )).rows[0].res,
  );
  const testProductId = reg.product.id;

  // 5. Generate test order & invoice
  const draft = await asUser(helperId, async () =>
    (await db.query(
      `select public.save_order($1::uuid, null, null, $2::jsonb, true) as res`,
      ["30000000-0000-4000-8000-000000000002", JSON.stringify([{ product_id: testProductId, quantity: 2 }])],
    )).rows[0].res,
  );
  await asUser(billerId, async () => {
    await db.query(`select public.transition_order($1::uuid, $2::uuid, $3, 'CLAIM', null)`, ["30000000-0000-4000-8000-000000000003", draft.order_id, draft.version]);
    const rev = (await db.query(`select public.review_order($1::uuid) as res`, [draft.order_id])).rows[0].res;
    await db.query(`select public.finalize_invoice($1::uuid, $2::uuid, $3, $4)`, ["30000000-0000-4000-8000-000000000004", draft.order_id, rev.version, rev.price_token]);
  });

  // 6. Execute controlled go-live cleanup procedure
  await db.exec(`
    begin;
    delete from public.invoice_items ii using public.invoices inv where ii.invoice_id = inv.id and inv.store_id = '${storeId}';
    delete from public.invoices where store_id = '${storeId}';
    delete from public.stock_movements where store_id = '${storeId}';
    delete from public.order_items oi using public.orders o where oi.order_id = o.id and o.store_id = '${storeId}';
    delete from public.orders where store_id = '${storeId}';
    delete from public.product_aliases where store_id = '${storeId}';
    delete from public.inventory where store_id = '${storeId}';
    delete from public.products where store_id = '${storeId}';
    delete from private.operations where store_id = '${storeId}';
    delete from public.audit_logs where store_id = '${storeId}';
    commit;
  `);

  // 7-8. Confirm business tables empty, infrastructure/store/staff intact, and empty-DB RPCs succeed
  for (const tbl of ["products", "product_aliases", "inventory", "stock_movements", "orders", "order_items", "invoices", "invoice_items"]) {
    const cnt = (await db.query(`select count(*)::int as c from public.${tbl}`)).rows[0].c;
    assert.equal(cnt, 0, `${tbl} must be empty after cleanup`);
  }
  assert.equal((await db.query(`select count(*)::int as c from public.stores`)).rows[0].c, 1);
  assert.equal((await db.query(`select count(*)::int as c from public.profiles`)).rows[0].c, 3);

  const emptyCat = await asUser(adminId, async () =>
    (await db.query(`select public.admin_inventory_filtered('', '', false, 0, 50, '') as res`)).rows[0].res,
  );
  assert.equal(emptyCat.total, 0);
  const emptyDash = await asUser(adminId, async () =>
    (await db.query(`select public.owner_dashboard() as res`)).rows[0].res,
  );
  assert.equal(emptyDash.invoice_count, 0);
  const emptyMatch = await asUser(helperId, async () =>
    (await db.query(`select * from public.match_inventory_products('atta', null, null, null, null)`)).rows,
  );
  assert.equal(emptyMatch.length, 0);

  // 9-13. Register fresh live product, add stock, process order, finalize invoice, verify stock & dashboard
  const liveReg = await asUser(adminId, async () =>
    (await db.query(
      `select public.register_product($1::uuid, $2::jsonb, 5) as res`,
      ["30000000-0000-4000-8000-000000000005", JSON.stringify({
        sku_code: "LIVE-RICE-1KG",
        name: "Basmati Rice",
        brand: "LiveBrand",
        variant: "Classic",
        package_size: 1,
        package_unit: "kg",
        selling_unit: "pc",
        mrp: 120,
        selling_price: 110,
        purchase_price: 90,
        gst_rate: 0,
        category: "Grains",
      })],
    )).rows[0].res,
  );
  const liveProductId = liveReg.product.id;

  const liveOrder = await asUser(helperId, async () =>
    (await db.query(
      `select public.save_order($1::uuid, null, null, $2::jsonb, true) as res`,
      ["30000000-0000-4000-8000-000000000006", JSON.stringify([{ product_id: liveProductId, quantity: 2 }])],
    )).rows[0].res,
  );
  await asUser(billerId, async () => {
    await db.query(`select public.transition_order($1::uuid, $2::uuid, $3, 'CLAIM', null)`, ["30000000-0000-4000-8000-000000000007", liveOrder.order_id, liveOrder.version]);
    const rev = (await db.query(`select public.review_order($1::uuid) as res`, [liveOrder.order_id])).rows[0].res;
    await db.query(`select public.finalize_invoice($1::uuid, $2::uuid, $3, $4)`, ["30000000-0000-4000-8000-000000000008", liveOrder.order_id, rev.version, rev.price_token]);
  });

  const finalStock = (await db.query(`select quantity::int as q from public.inventory where product_id = $1`, [liveProductId])).rows[0].q;
  assert.equal(finalStock, 3, "Stock must deduct from 5 to 3");
  const liveDash = await asUser(adminId, async () =>
    (await db.query(`select public.owner_dashboard() as res`)).rows[0].res,
  );
  assert.equal(liveDash.invoice_count, 1);

  console.log("Verified zero-code-change go-live cleanup, empty-database states, and post-cleanup live billing.");
} finally {
  await db.close();
}
