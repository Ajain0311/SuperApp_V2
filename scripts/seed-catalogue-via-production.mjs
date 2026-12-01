/**
 * Seed catalogue products through the live Vercel app session (no local anon key required).
 *
 * Usage:
 *   set SEED_OWNER_PASSWORD=...
 *   node scripts/seed-catalogue-via-production.mjs
 *   set SEED_FIXTURE=tests/fixtures/rural-store-catalogue-500.json
 *   node scripts/seed-catalogue-via-production.mjs
 *
 * Optional:
 *   SEED_BASE_URL (default https://martproductfortest.vercel.app)
 *   SEED_OWNER_USER (default owner)
 *   SEED_FIXTURE (default tests/fixtures/general-store-catalogue-100.json)
 *   SEED_EXPECT_COUNT (optional exact length check; omit to accept any non-empty array)
 *   SEED_REPORT (optional report path)
 *
 * Never logs passwords. Uses Playwright Chromium once via npx (not added to package.json).
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const fixturePath = process.env.SEED_FIXTURE
  ? (process.env.SEED_FIXTURE.includes(":") || process.env.SEED_FIXTURE.startsWith("/") || process.env.SEED_FIXTURE.startsWith("\\")
      ? process.env.SEED_FIXTURE
      : join(root, process.env.SEED_FIXTURE))
  : join(root, "tests", "fixtures", "general-store-catalogue-100.json");
const reportPath = process.env.SEED_REPORT
  ? process.env.SEED_REPORT
  : join(root, "tests", "fixtures", `${basename(fixturePath, ".json")}.seed-report.json`);
const runnerPath = join(root, "scripts", "_seed-catalogue-playwright-runner.mjs");

const baseUrl = (process.env.SEED_BASE_URL || "https://martproductfortest.vercel.app").replace(/\/$/, "");
const user = process.env.SEED_OWNER_USER || "owner";
const password = process.env.SEED_OWNER_PASSWORD || process.env.STAFF_OWNER_PASSWORD || "";
const expectCount = process.env.SEED_EXPECT_COUNT ? Number(process.env.SEED_EXPECT_COUNT) : null;

if (!password) {
  console.error("Set SEED_OWNER_PASSWORD (or STAFF_OWNER_PASSWORD).");
  process.exit(1);
}
if (!existsSync(fixturePath)) {
  console.error(`Missing fixture: ${fixturePath}`);
  process.exit(1);
}

const products = JSON.parse(readFileSync(fixturePath, "utf8"));
if (!Array.isArray(products) || products.length < 1) {
  console.error(`Fixture must be a non-empty array: ${fixturePath}`);
  process.exit(1);
}
if (expectCount != null && products.length !== expectCount) {
  console.error(`Expected ${expectCount} products in fixture, got ${products.length}`);
  process.exit(1);
}

writeFileSync(
  runnerPath,
  `
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const baseUrl = process.env.SEED_BASE_URL;
const user = process.env.SEED_OWNER_USER;
const password = process.env.SEED_OWNER_PASSWORD;
const fixturePath = process.env.SEED_FIXTURE;
const reportPath = process.env.SEED_REPORT;

const products = JSON.parse(readFileSync(fixturePath, "utf8"));

function packageDefaults(unit) {
  if (unit === "kg") return { package_size: "1", package_unit: "kg" };
  if (unit === "l") return { package_size: "1", package_unit: "l" };
  if (unit === "pouch") return { package_size: "1", package_unit: "pouch" };
  if (unit === "packet") return { package_size: "1", package_unit: "packet" };
  return { package_size: "1", package_unit: "pc" };
}

function toLegacy(product) {
  const selling = product.selling_unit;
  const pkg = packageDefaults(selling);
  // Hosted without stock-free migration: map pouch/packet -> pc
  if (selling === "pouch" || selling === "packet") {
    return {
      ...product,
      selling_unit: "pc",
      package_size: "1",
      package_unit: "pc",
      variant: product.variant || (selling === "pouch" ? "pouch" : "packet"),
    };
  }
  return { ...product, ...pkg, package_size: product.package_size || pkg.package_size, package_unit: product.package_unit || pkg.package_unit };
}

async function postOperation(page, body) {
  return page.evaluate(async (payload) => {
    const response = await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(payload),
    });
    const json = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, json };
  }, body);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();
const results = [];
let created = 0, skipped = 0, failed = 0, mode = "unknown";

try {
  await page.goto(baseUrl + "/login", { waitUntil: "networkidle", timeout: 120000 });
  await page.fill('input[name="username"]', user);
  await page.fill('input[name="password"]', password);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 120000 }),
    page.click('button[type="submit"]'),
  ]);

  // Probe which operation works
  const probe = products[0];
  const probeLegacy = toLegacy(probe);
  const upsertProbe = await postOperation(page, {
    operation: "UPSERT_CATALOGUE_PRODUCT",
    key: randomUUID(),
    product: {
      name: probe.name,
      brand: probe.brand || "",
      category: probe.category,
      subcategory: probe.subcategory || "",
      variant: probe.variant || "",
      selling_price: String(probe.selling_price),
      selling_unit: probe.selling_unit,
      package_size: probeLegacy.package_size,
      package_unit: probe.selling_unit === "pouch" || probe.selling_unit === "packet" ? probe.selling_unit : probeLegacy.package_unit,
      aliases: probe.aliases || [],
      active: true,
    },
  });

  let useRegister = false;
  if (upsertProbe.ok) {
    mode = "UPSERT_CATALOGUE_PRODUCT";
    created += 1;
    results.push({ index: 0, label: probe.name, status: "created", mode });
  } else {
    useRegister = true;
    mode = "REGISTER_PRODUCT";
    const regProbe = await postOperation(page, {
      operation: "REGISTER_PRODUCT",
      key: randomUUID(),
      openingQuantity: "0",
      product: {
        name: probeLegacy.name,
        brand: probeLegacy.brand || "",
        category: probeLegacy.category,
        variant: probeLegacy.variant || "",
        package_size: probeLegacy.package_size,
        package_unit: probeLegacy.package_unit,
        selling_unit: probeLegacy.selling_unit,
        mrp: String(probe.selling_price),
        selling_price: String(probe.selling_price),
        purchase_price: "0",
      },
    });
    if (!regProbe.ok) {
      throw new Error("Login ok but both UPSERT and REGISTER failed for first product: " + JSON.stringify(regProbe));
    }
    created += 1;
    results.push({ index: 0, label: probe.name, status: "created", mode });
  }

  for (let i = 1; i < products.length; i++) {
    const raw = products[i];
    const legacy = toLegacy(raw);
    let res;
    if (!useRegister) {
      res = await postOperation(page, {
        operation: "UPSERT_CATALOGUE_PRODUCT",
        key: randomUUID(),
        product: {
          name: raw.name,
          brand: raw.brand || "",
          category: raw.category,
          subcategory: raw.subcategory || "",
          variant: raw.variant || "",
          selling_price: String(raw.selling_price),
          selling_unit: raw.selling_unit,
          package_size: legacy.package_size,
          package_unit: raw.selling_unit === "pouch" || raw.selling_unit === "packet" ? raw.selling_unit : legacy.package_unit,
          aliases: raw.aliases || [],
          active: true,
        },
      });
      if (!res.ok && (res.status === 500 || res.status === 400)) {
        // fall back for remainder
        useRegister = true;
        mode = "REGISTER_PRODUCT";
      }
    }
    if (useRegister) {
      res = await postOperation(page, {
        operation: "REGISTER_PRODUCT",
        key: randomUUID(),
        openingQuantity: "0",
        product: {
          name: legacy.name,
          brand: legacy.brand || "",
          category: legacy.category,
          variant: legacy.variant || "",
          package_size: legacy.package_size,
          package_unit: legacy.package_unit,
          selling_unit: legacy.selling_unit,
          mrp: String(raw.selling_price),
          selling_price: String(raw.selling_price),
          purchase_price: "0",
        },
      });
    }

    let status = "failed";
    if (res?.ok) status = "created";
    else if (res?.status === 409) status = "skipped";
    else if (String(res?.json?.error?.code || "").includes("CONFLICT")) status = "skipped";

    if (status === "created") created += 1;
    else if (status === "skipped") skipped += 1;
    else failed += 1;

    results.push({
      index: i,
      label: raw.name + " / " + (raw.variant || ""),
      status,
      mode: useRegister ? "REGISTER_PRODUCT" : "UPSERT_CATALOGUE_PRODUCT",
      httpStatus: res?.status,
      error: res?.ok ? undefined : res?.json?.error?.code || res?.status,
    });

    if ((i + 1) % 10 === 0) {
      console.log("Progress " + (i + 1) + "/100 created=" + created + " skipped=" + skipped + " failed=" + failed);
    }
  }

  // Quick verify: open admin products page
  await page.goto(baseUrl + "/admin", { waitUntil: "domcontentloaded", timeout: 120000 });
  const adminTitle = await page.title();

  const report = {
    baseUrl,
    user,
    mode,
    totals: { created, skipped, failed, total: products.length },
    adminTitle,
    results,
    finishedAt: new Date().toISOString(),
  };
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.totals));
  if (failed > 0) process.exitCode = 2;
} finally {
  await browser.close();
}
`,
  "utf8",
);

console.log("Installing Playwright Chromium (one-time for seed)...");
const install = spawnSync("npx", ["--yes", "playwright", "install", "chromium"], {
  cwd: root,
  shell: true,
  stdio: "inherit",
  env: process.env,
});
if (install.status !== 0) {
  console.error("Playwright install failed");
  process.exit(install.status || 1);
}

// Ensure playwright package is resolvable for the runner
const ensurePw = spawnSync("npm", ["install", "--no-save", "playwright"], {
  cwd: root,
  shell: true,
  stdio: "inherit",
  env: process.env,
});
if (ensurePw.status !== 0) {
  console.error("npm install playwright failed");
  process.exit(ensurePw.status || 1);
}

console.log(`Seeding ${products.length} products via ${baseUrl} as ${user}...`);
const run = spawnSync(
  process.execPath,
  [runnerPath],
  {
    cwd: root,
    shell: false,
    stdio: "inherit",
    env: {
      ...process.env,
      SEED_BASE_URL: baseUrl,
      SEED_OWNER_USER: user,
      SEED_OWNER_PASSWORD: password,
      SEED_FIXTURE: fixturePath,
      SEED_REPORT: reportPath,
    },
  },
);

process.exit(run.status ?? 1);
