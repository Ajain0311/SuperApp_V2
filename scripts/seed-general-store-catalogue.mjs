/**
 * Seed ~100 general-store catalogue products into hosted Supabase as owner.
 *
 * # requires .env.local with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SEED_OWNER_PASSWORD
 * node scripts/seed-general-store-catalogue.mjs
 * node scripts/verify-general-store-catalogue.mjs
 *
 * Optional env:
 *   SEED_OWNER_PASSWORD or STAFF_OWNER_PASSWORD — owner password (username `owner` → owner@superapp.local)
 *   SEED_BASE_URL — informational only (default https://martproductfortest.vercel.app); seeding uses Supabase RPC
 *
 * Prefers upsert_catalogue_product; falls back to register_product(opening 0) if the RPC is missing
 * (hosted migration 20261130001000 not applied). Never logs passwords or keys.
 */

import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const fixturePath = join(root, "tests", "fixtures", "general-store-catalogue-100.json");
const reportPath = join(root, "tests", "fixtures", "general-store-catalogue-100.seed-report.json");
const ownerEmail = "owner@superapp.local";
const defaultBaseUrl = "https://martproductfortest.vercel.app";

const SELLING_UNITS = new Set(["pc", "kg", "l", "pouch", "packet"]);
const PACKAGE_UNITS = new Set(["pc", "g", "kg", "ml", "l", "pouch", "packet"]);
const LEGACY_SELLING = new Set(["pc", "kg", "l"]);
const LEGACY_PACKAGE = new Set(["pc", "g", "kg", "ml", "l"]);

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

function money(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid money value: ${String(value)}`);
  return String(Math.round(n * 100) / 100);
}

function decimalSize(value, fallback = "1") {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`Invalid package_size: ${String(value)}`);
  return String(n);
}

function defaultPackageUnit(sellingUnit) {
  switch (sellingUnit) {
    case "kg":
      return "kg";
    case "l":
      return "l";
    case "pouch":
      return "pouch";
    case "packet":
      return "packet";
    default:
      return "pc";
  }
}

function packageFits(selling, pack) {
  if (selling === "kg") return pack === "g" || pack === "kg";
  if (selling === "l") return pack === "ml" || pack === "l";
  if (selling === "pc") return pack === "pc";
  if (selling === "pouch") return pack === "pouch";
  if (selling === "packet") return pack === "packet";
  return false;
}

function normalizeProduct(raw, index) {
  if (!raw || typeof raw !== "object") throw new Error(`Fixture item ${index} is not an object`);
  const name = String(raw.name ?? "").trim();
  const category = String(raw.category ?? "").trim();
  if (!name || !category) throw new Error(`Fixture item ${index} requires name and category`);

  const selling_unit = String(raw.selling_unit ?? "pc").trim().toLowerCase();
  if (!SELLING_UNITS.has(selling_unit)) {
    throw new Error(`Fixture item ${index} has invalid selling_unit: ${selling_unit}`);
  }
  const package_unit = String(raw.package_unit ?? defaultPackageUnit(selling_unit)).trim().toLowerCase();
  if (!PACKAGE_UNITS.has(package_unit)) {
    throw new Error(`Fixture item ${index} has invalid package_unit: ${package_unit}`);
  }
  const package_size = decimalSize(raw.package_size, "1");
  if (!packageFits(selling_unit, package_unit)) {
    throw new Error(
      `Fixture item ${index}: package_unit ${package_unit} does not fit selling_unit ${selling_unit}`,
    );
  }

  const selling_price = money(raw.selling_price);
  if (selling_price == null) throw new Error(`Fixture item ${index} requires selling_price`);
  const mrp = money(raw.mrp) ?? selling_price;
  if (Number(mrp) < Number(selling_price)) {
    throw new Error(`Fixture item ${index}: mrp must be >= selling_price`);
  }

  const aliases = Array.isArray(raw.aliases)
    ? raw.aliases
        .filter((a) => a && String(a.alias ?? "").trim())
        .map((a) => ({
          alias: String(a.alias).trim(),
          language: ["hi", "en", "hinglish", "local"].includes(String(a.language ?? "").toLowerCase())
            ? String(a.language).toLowerCase()
            : "en",
        }))
    : [];

  return {
    index,
    name,
    brand: String(raw.brand ?? "").trim(),
    category,
    subcategory: String(raw.subcategory ?? "").trim(),
    variant: String(raw.variant ?? "").trim(),
    selling_price,
    mrp,
    purchase_price: money(raw.purchase_price) ?? "0",
    selling_unit,
    package_size,
    package_unit,
    sku_code: raw.sku_code != null && String(raw.sku_code).trim() ? String(raw.sku_code).trim() : null,
    aliases,
    active: raw.active !== false,
    label: [name, raw.variant, `₹${selling_price}`, selling_unit].filter(Boolean).join(" / "),
  };
}

function toLegacyUnits(product) {
  let selling_unit = product.selling_unit;
  let package_unit = product.package_unit;
  let package_size = product.package_size;
  // Hosted without 20261130001000 rejects pouch/packet CHECKs.
  if (!LEGACY_SELLING.has(selling_unit)) selling_unit = "pc";
  if (!LEGACY_PACKAGE.has(package_unit)) {
    package_unit = "pc";
    package_size = "1";
  }
  if (selling_unit === "kg" && !(package_unit === "g" || package_unit === "kg")) {
    package_unit = "kg";
    package_size = product.package_size;
  }
  if (selling_unit === "l" && !(package_unit === "ml" || package_unit === "l")) {
    package_unit = "l";
    package_size = product.package_size;
  }
  if (selling_unit === "pc" && package_unit !== "pc") {
    package_unit = "pc";
    package_size = "1";
  }
  return { ...product, selling_unit, package_unit, package_size };
}

function cataloguePayload(product) {
  return {
    name: product.name,
    brand: product.brand,
    category: product.category,
    subcategory: product.subcategory,
    variant: product.variant,
    selling_price: product.selling_price,
    mrp: product.mrp,
    purchase_price: product.purchase_price,
    selling_unit: product.selling_unit,
    package_size: product.package_size,
    package_unit: product.package_unit,
    aliases: product.aliases,
    active: product.active,
  };
}

function registerPayload(product, skuCode) {
  const legacy = toLegacyUnits(product);
  return {
    sku_code: skuCode,
    name: legacy.name,
    brand: legacy.brand,
    category: legacy.category,
    variant: legacy.variant,
    package_size: legacy.package_size,
    package_unit: legacy.package_unit,
    selling_unit: legacy.selling_unit,
    mrp: legacy.mrp,
    selling_price: legacy.selling_price,
    purchase_price: legacy.purchase_price,
  };
}

function makeSku(storeId, profileId, key, index) {
  const digest = createHash("sha256")
    .update(JSON.stringify([storeId, profileId, String(key).toLowerCase(), index]))
    .digest("hex");
  return `SKU-${digest.slice(0, 24).toUpperCase()}`;
}

function isMissingRpc(error, fnName) {
  if (!error) return false;
  const msg = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();
  const code = String(error.code ?? "");
  return (
    code === "PGRST202" ||
    code === "42883" ||
    msg.includes(`function public.${fnName}`) ||
    msg.includes(`${fnName}(`) ||
    (msg.includes(fnName) && (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

function isDuplicateOrConflict(error, data) {
  if (data && data.created === false) return true;
  if (!error) return false;
  const msg = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  const code = String(error.code ?? "");
  return (
    code === "23505" ||
    msg.includes("duplicate") ||
    msg.includes("already exists") ||
    msg.includes("belongs to another product") ||
    msg.includes("conflict")
  );
}

function statusFromData(data) {
  if (data?.created === true) return "created";
  if (data?.created === false) return "skipped";
  if (data?.product || data?.product_id) return "updated";
  return "updated";
}

function loadFixtureProducts() {
  if (!existsSync(fixturePath)) {
    throw new Error(
      `Fixture not found: ${fixturePath}. Wait for tests/fixtures/general-store-catalogue-100.json from the parallel fixture agent, then re-run.`,
    );
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(fixturePath, "utf8"));
  } catch (err) {
    throw new Error(`Could not parse fixture JSON at ${fixturePath}: ${err.message}`);
  }
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.products)
      ? parsed.products
      : Array.isArray(parsed?.items)
        ? parsed.items
        : null;
  if (!list) throw new Error("Fixture must be an array or an object with a products/items array.");
  if (list.length < 1) throw new Error("Fixture contains no products.");
  return list.map((item, i) => normalizeProduct(item, i));
}

async function seedViaUpsert(supabase, product) {
  const key = randomUUID();
  const { data, error } = await supabase.rpc("upsert_catalogue_product", {
    p_operation_key: key,
    p_product: cataloguePayload(product),
    p_product_id: null,
  });
  if (isMissingRpc(error, "upsert_catalogue_product")) {
    return { missingRpc: true };
  }
  if (error) {
    if (isDuplicateOrConflict(error, data)) {
      return { status: "skipped", productId: data?.product?.id ?? null, mode: "upsert" };
    }
    return { status: "failed", error: error.message ?? error.code ?? "upsert failed", mode: "upsert" };
  }
  return {
    status: statusFromData(data),
    productId: data?.product?.id ?? data?.product_id ?? null,
    mode: "upsert",
  };
}

async function seedViaRegister(supabase, product, profile) {
  const key = randomUUID();
  const sku = product.sku_code ?? makeSku(profile.store_id, profile.id, key, product.index);
  const { data, error } = await supabase.rpc("register_product", {
    p_key: key,
    p_product: registerPayload(product, sku),
    p_opening_quantity: 0,
  });
  if (error) {
    if (isDuplicateOrConflict(error, data)) {
      return { status: "skipped", productId: data?.product?.id ?? null, mode: "register" };
    }
    return {
      status: "failed",
      error: error.message ?? error.code ?? "register_product failed",
      mode: "register",
    };
  }
  return {
    status: statusFromData(data),
    productId: data?.product?.id ?? null,
    mode: "register",
  };
}

async function main() {
  const products = loadFixtureProducts();
  console.log(`Loaded ${products.length} products from fixture.`);

  loadEnvLocal(join(root, ".env.local"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const password =
    process.env.SEED_OWNER_PASSWORD?.trim() || process.env.STAFF_OWNER_PASSWORD?.trim() || "";
  const baseUrl = (process.env.SEED_BASE_URL?.trim() || defaultBaseUrl).replace(/\/$/, "");

  if (!url || !anon) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required in .env.local");
  }
  if (!password) {
    throw new Error("Set SEED_OWNER_PASSWORD or STAFF_OWNER_PASSWORD in .env.local (value not logged).");
  }

  console.log(`Target app (info): ${baseUrl}`);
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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, store_id, role, active")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError || !profile?.active || profile.role !== "ADMIN") {
    throw new Error(
      `Owner profile check failed (need active ADMIN): ${profileError?.message ?? "missing/inactive/non-admin"}`,
    );
  }

  let mode = "upsert";
  const results = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < products.length; i += 1) {
    const product = products[i];
    let outcome;

    if (mode === "upsert") {
      outcome = await seedViaUpsert(supabase, product);
      if (outcome.missingRpc) {
        mode = "register";
        console.log(
          "upsert_catalogue_product unavailable — falling back to register_product (openingQuantity 0).",
        );
        outcome = await seedViaRegister(supabase, product, profile);
      }
    } else {
      outcome = await seedViaRegister(supabase, product, profile);
    }

    const status = outcome.status ?? "failed";
    if (status === "created") created += 1;
    else if (status === "updated") updated += 1;
    else if (status === "skipped") skipped += 1;
    else failed += 1;

    results.push({
      index: i,
      label: product.label,
      mode: outcome.mode ?? mode,
      status,
      product_id: outcome.productId ?? null,
      error: outcome.error ?? null,
    });
    console.log(
      `[${i + 1}/${products.length}] ${status} (${outcome.mode ?? mode}) ${product.label}` +
        (outcome.error ? ` — ${outcome.error}` : ""),
    );
  }

  const summary = {
    created,
    updated,
    skipped,
    failed,
    total: products.length,
    mode_final: mode,
    fixture: "tests/fixtures/general-store-catalogue-100.json",
    owner_email: ownerEmail,
    seeded_at: new Date().toISOString(),
    base_url: baseUrl,
  };

  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify({ summary, results }, null, 2), "utf8");

  console.log("—");
  console.log(
    `Summary: created=${created} updated=${updated} skipped=${skipped} failed=${failed} total=${products.length} mode=${mode}`,
  );
  console.log(`Report: ${reportPath}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
