/**
 * Verify hosted general-store catalogue after seed.
 *
 * # requires .env.local with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SEED_OWNER_PASSWORD
 * node scripts/verify-general-store-catalogue.mjs
 * node scripts/verify-general-store-catalogue.mjs --min 100
 *
 * Exits non-zero if fewer than --min active products match seed fixture names,
 * or if critical UAT SKUs are missing. Never logs passwords or keys.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const fixturePath = join(root, "tests", "fixtures", "general-store-catalogue-100.json");
const ownerEmail = "owner@superapp.local";

function loadEnvLocal(path) {
  if (!existsSync(path)) {
    throw new Error(
      `Missing ${path}. Copy .env.example and set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SEED_OWNER_PASSWORD.`,
    );
  }
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] == null || process.env[key] === "") process.env[key] = value;
  }
}

function parseArgs(argv) {
  let min = 100;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--min" && argv[i + 1]) {
      min = Number(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith("--min=")) {
      min = Number(arg.slice("--min=".length));
    }
  }
  if (!Number.isFinite(min) || min < 1) {
    throw new Error(`Invalid --min value`);
  }
  return { min: Math.floor(min) };
}

function norm(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function moneyNum(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function loadFixtureNames() {
  if (!existsSync(fixturePath)) {
    throw new Error(
      `Fixture not found: ${fixturePath}. Seed/verify need tests/fixtures/general-store-catalogue-100.json.`,
    );
  }
  const parsed = JSON.parse(readFileSync(fixturePath, "utf8"));
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.products)
      ? parsed.products
      : Array.isArray(parsed?.items)
        ? parsed.items
        : null;
  if (!list?.length) throw new Error("Fixture has no products.");
  return list.map((p) => ({
    name: String(p.name ?? "").trim(),
    variant: String(p.variant ?? "").trim(),
    selling_price: moneyNum(p.selling_price),
    selling_unit: norm(p.selling_unit || "pc"),
    brand: String(p.brand ?? "").trim(),
  }));
}

function identityKey(row) {
  return `${norm(row.name)}|${norm(row.variant)}|${moneyNum(row.selling_price) ?? ""}|${norm(row.selling_unit)}`;
}

function nameKey(row) {
  return norm(row.name);
}

/** Critical UAT patterns from stock-free voice billing scenarios. */
const CRITICAL = [
  {
    id: "Rice 70",
    test: (p) => norm(p.name) === "rice" && moneyNum(p.selling_price) === 70,
  },
  {
    id: "Rice 80",
    test: (p) => norm(p.name) === "rice" && moneyNum(p.selling_price) === 80,
  },
  {
    id: "Mix Dal",
    test: (p) => norm(p.name) === "mix dal" || norm(p.name).includes("mix dal"),
  },
  {
    id: "Surf Excel 10 pouch",
    test: (p) =>
      (norm(p.name).includes("surf excel") || norm(p.brand).includes("surf excel")) &&
      moneyNum(p.selling_price) === 10 &&
      (norm(p.selling_unit) === "pouch" || norm(p.package_unit) === "pouch" || norm(p.selling_unit) === "pc"),
  },
  {
    id: "Surf Excel 20 pouch",
    test: (p) =>
      (norm(p.name).includes("surf excel") || norm(p.brand).includes("surf excel")) &&
      moneyNum(p.selling_price) === 20 &&
      (norm(p.selling_unit) === "pouch" || norm(p.package_unit) === "pouch" || norm(p.selling_unit) === "pc"),
  },
];

async function listActiveProducts(supabase) {
  const pageSize = 1000;
  let from = 0;
  const rows = [];
  for (;;) {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, brand, variant, selling_price, selling_unit, package_unit, package_size, active")
      .eq("active", true)
      .order("name", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`products select failed: ${error.message ?? error.code}`);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function countViaAdminRpc(supabase) {
  const { data, error } = await supabase.rpc("admin_inventory_filtered", {
    p_query: "",
    p_category: null,
    p_brand: null,
    p_low_stock: false,
    p_offset: 0,
    p_limit: 1,
  });
  if (error) return null;
  const total = Number(data?.total);
  return Number.isFinite(total) ? total : null;
}

async function main() {
  const { min } = parseArgs(process.argv.slice(2));
  loadEnvLocal(join(root, ".env.local"));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const password =
    process.env.SEED_OWNER_PASSWORD?.trim() || process.env.STAFF_OWNER_PASSWORD?.trim() || "";

  if (!url || !anon) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required in .env.local");
  }
  if (!password) {
    throw new Error("Set SEED_OWNER_PASSWORD or STAFF_OWNER_PASSWORD in .env.local (value not logged).");
  }

  const fixture = loadFixtureNames();
  const fixtureNameSet = new Set(fixture.map((p) => nameKey(p)).filter(Boolean));
  const fixtureIdentitySet = new Set(fixture.map(identityKey));

  console.log(`Signing in as ${ownerEmail}…`);
  const supabase = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: ownerEmail,
    password,
  });
  if (authError || !authData.user) {
    throw new Error(`Owner sign-in failed: ${authError?.message ?? "no user"}`);
  }

  const products = await listActiveProducts(supabase);
  const rpcTotal = await countViaAdminRpc(supabase);

  const matchedByName = products.filter((p) => fixtureNameSet.has(nameKey(p)));
  const matchedByIdentity = products.filter((p) => fixtureIdentitySet.has(identityKey(p)));
  // Prefer identity matches; fall back to distinct fixture-name hits for --min gate.
  const matchedCount = Math.max(matchedByIdentity.length, matchedByName.length);

  console.log(`Active products (table): ${products.length}`);
  if (rpcTotal != null) console.log(`Admin catalogue total (rpc): ${rpcTotal}`);
  console.log(`Fixture products: ${fixture.length}`);
  console.log(`Matched seed names: ${matchedByName.length}`);
  console.log(`Matched seed identities (name|variant|price|unit): ${matchedByIdentity.length}`);
  console.log(`Using matched count for --min ${min}: ${matchedCount}`);

  const missingCritical = [];
  for (const check of CRITICAL) {
    if (!products.some(check.test)) missingCritical.push(check.id);
  }

  let ok = true;
  if (matchedCount < min) {
    ok = false;
    console.error(
      `FAIL: matched active products ${matchedCount} < required --min ${min}`,
    );
  } else {
    console.log(`PASS: matched active products ${matchedCount} >= ${min}`);
  }

  if (missingCritical.length) {
    ok = false;
    console.error(`FAIL: missing critical UAT SKUs: ${missingCritical.join(", ")}`);
  } else {
    console.log("PASS: critical UAT SKUs present (Rice 70/80, Mix Dal, Surf Excel 10/20 pouch).");
  }

  if (!ok) {
    process.exitCode = 1;
    return;
  }
  console.log("Catalogue verification OK.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
