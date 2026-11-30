import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const migrationsDirectory = "supabase/migrations";
const migrations = (await readdir(migrationsDirectory)).filter((name) => name.endsWith(".sql")).sort();

assert.ok(migrations.includes("20261129000900_order_customer.sql"));
assert.ok(migrations.includes("20261130001000_stock_free_billing.sql"));

const database = await PGlite.create({ extensions: { pg_trgm } });

try {
  await database.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create publication supabase_realtime;
  `);

  for (const migration of migrations) {
    await database.exec(await readFile(join(migrationsDirectory, migration), "utf8"));
  }

  const tables = await database.query(`
    select tablename
    from pg_tables
    where schemaname = 'public'
      and tablename in ('stores', 'orders', 'invoices', 'inventory')
    order by tablename
  `);

  assert.deepEqual(
    tables.rows.map(({ tablename }) => tablename),
    ["inventory", "invoices", "orders", "stores"],
  );

  const settingsFunction = await database.query(`
    select proname
    from pg_proc
    join pg_namespace on pg_namespace.oid = pg_proc.pronamespace
    where nspname = 'public' and proname = 'update_store_settings'
  `);
  assert.equal(settingsFunction.rows.length, 1, "store settings must remain an authorized database function");

  const publication = await database.query(`
    select tablename
    from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'orders'
  `);
  assert.equal(publication.rows.length, 1, "orders must be published for isolated Realtime tests");

  const ids = {
    store: "00000000-0000-4000-8000-000000000001",
    helper: "00000000-0000-4000-8000-000000000002",
    biller: "00000000-0000-4000-8000-000000000003",
    product: "00000000-0000-4000-8000-000000000004",
    orderKey: "00000000-0000-4000-8000-000000000005",
    claimKey: "00000000-0000-4000-8000-000000000006",
    invoiceKey: "00000000-0000-4000-8000-000000000007",
  };

  await database.exec(`
    insert into public.stores(id, name) values ('${ids.store}', 'Isolated CI Shop');
    insert into auth.users(id) values ('${ids.helper}'), ('${ids.biller}');
    insert into public.profiles(id, store_id, display_name, role) values
      ('${ids.helper}', '${ids.store}', 'CI Helper', 'HELPER'),
      ('${ids.biller}', '${ids.store}', 'CI Biller', 'BILLER');
    insert into public.products(
      id, store_id, sku_code, name, category, package_size, package_unit, selling_unit,
      mrp, selling_price, purchase_price, gst_rate
    ) values (
      '${ids.product}', '${ids.store}', 'CI-250G', 'CI Product', 'CI', 250, 'g', 'pc',
      120, 100, 50, 10
    );
    insert into public.inventory(store_id, product_id, quantity)
      values ('${ids.store}', '${ids.product}', 5);
  `);

  const actAs = async (id) => {
    await database.exec(`
      reset role;
      select set_config('request.jwt.claim.sub', '${id}', false);
      set role authenticated;
    `);
  };
  const result = async (sql, params) => (await database.query(sql, params)).rows[0];

  await actAs(ids.helper);
  const saved = await result(
    "select public.save_order($1, null, null, $2::jsonb, true, $3::jsonb) as payload",
    [ids.orderKey, JSON.stringify([{ product_id: ids.product, quantity: "3" }]), JSON.stringify({name:"Fixture Customer",mobile:"9876543210",notes:"Bag separately"})],
  );
  assert.equal(saved.payload.status, "SUBMITTED");

  await actAs(ids.biller);
  const claimed = await result(
    "select public.transition_order($1, $2, $3, 'CLAIM', null) as payload",
    [ids.claimKey, saved.payload.order_id, saved.payload.version],
  );
  const review = await result("select public.review_order($1) as payload", [saved.payload.order_id]);
  const invoice = await result(
    "select public.finalize_invoice($1, $2, $3, $4) as payload",
    [ids.invoiceKey, saved.payload.order_id, claimed.payload.version, review.payload.price_token],
  );
  const replay = await result(
    "select public.finalize_invoice($1, $2, $3, $4) as payload",
    [ids.invoiceKey, saved.payload.order_id, claimed.payload.version, review.payload.price_token],
  );
  assert.equal(replay.payload.invoice_id, invoice.payload.invoice_id, "invoice finalization must be idempotent");

  await database.exec("reset role");
  await database.query("update public.orders set customer_name='Later correction',customer_mobile=null where id=$1",[saved.payload.order_id]);
  const snapshot = await result("select customer_name, customer_mobile, helper_name from public.invoices where id=$1",[invoice.payload.invoice_id]);
  assert.deepEqual(snapshot,{customer_name:"Fixture Customer",customer_mobile:"9876543210",helper_name:"CI Helper"});
  const invoiceCount = await database.query("select count(*)::int as count from public.invoices");
  const stock = await database.query("select quantity::text as quantity from public.inventory where product_id = $1", [ids.product]);
  assert.equal(invoiceCount.rows[0].count, 1, "a retried invoice request must create one invoice");
  assert.equal(stock.rows[0].quantity, "2.000", "the finalized sale must deduct stock exactly once");

  const directIds = {
    admin: "00000000-0000-4000-8000-000000000011",
    pouchProduct: "00000000-0000-4000-8000-000000000012",
    upsertKey: "00000000-0000-4000-8000-000000000013",
    directBillKey: "00000000-0000-4000-8000-000000000014",
  };

  await database.exec("reset role");
  await database.exec(`
    insert into auth.users(id) values ('${directIds.admin}');
    insert into public.profiles(id, store_id, display_name, role) values
      ('${directIds.admin}', '${ids.store}', 'CI Admin', 'ADMIN');
  `);

  await actAs(directIds.admin);
  const catalogue = await result(
    "select public.upsert_catalogue_product($1, $2::jsonb, null) as payload",
    [
      directIds.upsertKey,
      JSON.stringify({
        name: "Surf Excel",
        category: "Detergent",
        subcategory: "Pouch",
        brand: "Surf",
        selling_unit: "pouch",
        package_unit: "pouch",
        package_size: "1",
        selling_price: "10",
      }),
    ],
  );
  assert.equal(catalogue.payload.created, true, "catalogue upsert must create a pouch product");
  const pouchProductId = catalogue.payload.product.id;

  await actAs(ids.helper);
  const directBill = await result(
    "select public.create_direct_bill($1, $2::jsonb) as payload",
    [directIds.directBillKey, JSON.stringify([{ product_id: pouchProductId, quantity: "2" }])],
  );
  assert.equal(directBill.payload.total, "20.00");
  const directReplay = await result(
    "select public.create_direct_bill($1, $2::jsonb) as payload",
    [directIds.directBillKey, JSON.stringify([{ product_id: pouchProductId, quantity: "2" }])],
  );
  assert.equal(directReplay.payload.invoice_id, directBill.payload.invoice_id, "direct bill must be idempotent");

  await database.exec("reset role");
  const directMovements = await database.query(
    "select count(*)::int as count from public.stock_movements where reference_id = $1",
    [directBill.payload.invoice_id],
  );
  assert.equal(
    directMovements.rows[0].count,
    0,
    "create_direct_bill must create an invoice with zero stock_movements for that invoice reference",
  );
  const pouchStock = await database.query(
    "select quantity::text as quantity from public.inventory where product_id = $1",
    [pouchProductId],
  );
  assert.equal(pouchStock.rows[0].quantity, "0.000", "create_direct_bill must leave catalogue inventory at zero");

  console.log(
    `Applied ${migrations.length} migrations and verified isolated invoice idempotency, stock deduction, and stock-free direct billing.`,
  );
} finally {
  await database.close();
}
