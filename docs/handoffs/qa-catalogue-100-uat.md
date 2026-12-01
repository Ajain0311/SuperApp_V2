# QA handoff — General Store Catalogue 100 UAT

**Agent:** QA (qa_devops)  
**Date:** 2026-12-01  
**Scope:** Local fixture + unit/syntax verification for 100-item general-store catalogue seed. Hosted seeding may run separately.  
**Commit:** none (no commit requested)

## Task performed

1. Confirmed JSON fixture has exactly 100 items; summarized categories; listed critical UAT SKUs.  
2. Confirmed Markdown fixture exists and lists items 1–100.  
3. Ran local unit tests and `node --check` on seed/verify scripts.  
4. Wrote this handoff with human mic checklist and pass/fail matrix.

## Files created / modified

| Path | Action |
| --- | --- |
| `docs/handoffs/qa-catalogue-100-uat.md` | Created (this report) |

No product code changed. No commit. No passwords printed.

## Fixture verification

### JSON — `tests/fixtures/general-store-catalogue-100.json`

| Check | Result |
| --- | --- |
| Item count | **PASS** — exactly **100** |
| Shape | UPSERT-style fields: `name`, `brand`, `category`, `subcategory`, `variant`, `selling_price`, `selling_unit`, `aliases` (no stock fields) |

**Counts by category**

| Category | Count |
| --- | ---: |
| Bakery | 2 |
| Beverages | 8 |
| Biscuits | 6 |
| Condiments | 4 |
| Dairy | 6 |
| Detergents | 10 |
| Dry Fruits | 3 |
| Fruits | 2 |
| Household | 3 |
| Instant Food | 2 |
| Oils | 5 |
| Personal Care | 9 |
| Pulses | 8 |
| Snacks | 4 |
| Spices | 7 |
| Staples | 14 |
| Stationery | 1 |
| Vegetables | 6 |
| **Total** | **100** |

**Critical UAT items**

| Name | Brand | Variant | Price / unit | Sample aliases |
| --- | --- | --- | --- | --- |
| Rice | India Gate | `70 wala` | Rs 70.00/kg | chawal; 70 wala rice; 70 wale chawal; sasta chawal |
| Rice | India Gate | `80 wala` | Rs 80.00/kg | 80 wala rice; 80 wale chawal; achha chawal |
| Mix Dal | (none) | `Loose Mix` | Rs 120.00/kg | mix dal; mili juli dal; mixed dal |
| Surf Excel | Surf Excel | `Rs10 Pouch` | Rs 10.00/pouch | surf excel 10; das rupaye wala surf; surf 10 wala |
| Surf Excel | Surf Excel | `Rs20 Pouch` | Rs 20.00/pouch | surf excel 20; bees rupaye wala surf; surf 20 wala |

(Also present: Surf Excel Easy Wash 1kg @ Rs 145.00/pc — not in the core 70/80/Mix/10/20 focus set.)

### Markdown — `tests/fixtures/GENERAL_STORE_CATALOGUE_100.md`

| Check | Result |
| --- | --- |
| File exists | **PASS** |
| Numbered catalogue 1–100 | **PASS** — 100 entries, no gaps |
| Category totals | **PASS** — match JSON (Total **100**) |
| Voice mic focus set | Present (see checklist below) |

## Local checks (pass/fail)

| Check | Command | Result | Evidence |
| --- | --- | --- | --- |
| Bill pricing | `node tests/bill-pricing.test.mjs` | **PASS** | `bill-pricing tests passed` (exit 0) |
| Voice quantity / price-identity | `node tests/voice-quantity.mjs` | **PASS** | Verified colloquial qty, rice 70 vs 80, mix dal 100g, Surf Excel pouches, non-blocking stock (exit 0) |
| Seed script syntax | `node --check scripts/seed-general-store-catalogue.mjs` | **PASS** | exit 0 |
| Production seed script syntax | `node --check scripts/seed-catalogue-via-production.mjs` | **PASS** | exit 0 |
| Verify script syntax | `node --check scripts/verify-general-store-catalogue.mjs` | **PASS** | exit 0 |
| Hosted seed / live mic UAT | N/A (out of this task) | **NOT RUN** | May run separately; no credentials used here |

## Human testing checklist (mic phrases)

Use production app `https://martproductfortest.vercel.app/` after catalogue seed. Speak phrases; confirm matched **catalogue** price (spoken price = identity only). Bill → invoice → New Bill.

### Price-as-identity (must distinguish)

| # | Speak (sample) | Expect |
| --- | --- | --- |
| 1 | `do kilo 70 wale chawal` / `70 wala rice` | Rice India Gate **70 wala** @ **Rs 70/kg** |
| 2 | `ek kilo 80 wala rice` / `80 wale chawal` | Rice India Gate **80 wala** @ **Rs 80/kg** |
| 3 | `surf excel das rupaye wala` / `surf 10 wala` | Surf Excel **Rs10 Pouch** @ **Rs 10/pouch** |
| 4 | `surf 20 wala` / `bees rupaye wala surf` | Surf Excel **Rs20 Pouch** @ **Rs 20/pouch** |

### Pulses / staples / oils

| # | Speak (sample) | Expect |
| --- | --- | --- |
| 5 | `aadha kilo mix dal` / `mili juli dal` | Mix Dal @ **Rs 120/kg** (e.g. 0.5 kg → Rs 60) |
| 6 | `aadha kilo toor dal` / `masoor` | Matching dal line at catalogue price |
| 7 | `ek litre sarson tel` / `fortune oil` | Mustard / Fortune oil at catalogue price |
| 8 | `do kilo aata` / `chini` / `tata namak` | Atta / Sugar / Tata Salt matches |

### Dairy / snacks / spices

| # | Speak (sample) | Expect |
| --- | --- | --- |
| 9 | `amul doodh half litre` / `ek dozen anda` | Amul milk packet / Eggs @ catalogue |
| 10 | `parle g` / `maggi` / `lays` | Packet snacks at catalogue |
| 11 | `haldi` / `lal mirch` / `jeera` | Spice powders/seeds at catalogue |

### Pass criteria (human)

- [ ] Catalogue shows ~100 active products after seed  
- [ ] 70 wala vs 80 wala rice never cross-bill  
- [ ] Surf Excel 10 vs 20 pouch never cross-bill  
- [ ] Mix Dal quantity (e.g. 100g / aadha kilo) uses catalogue Rs 120/kg  
- [ ] Invoice line prices match catalogue, not spoken rupee as override  
- [ ] Ambiguous matches require explicit choice (no silent wrong pick)  
- [ ] Roman/Latin Indian English transcript; no Devanagari/Urdu/Arabic in filled fields  

## Configuration changes

None.

## Decisions

- Local verification only; hosted seed/UAT left for separate operator/QA run.  
- Critical set defined as Rice 70, Rice 80, Mix Dal, Surf Excel 10/20 per task.  
- Did not commit.

## Blockers / next steps

1. Run hosted seed (`seed-catalogue-via-production` or approved path) when credentials available.  
2. Execute human mic checklist on `https://martproductfortest.vercel.app/`.  
3. Run `scripts/verify-general-store-catalogue.mjs` against live store after seed.  
4. Architect may consolidate this into `PROJECT_MEMORY.md` at next checkpoint.
