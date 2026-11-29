# SuperApp V2 — Antigravity Deep Technical Audit Report

**Date:** 2026-11-29
**Audited Commit / Branch:** `0980a91` (`main`) / `feat/takeover-audit-voice-ux-perf`
**Production URL Verified:** `https://martproductfortest.vercel.app/`
**Supabase Project:** `gtecmwdczbktpzmtyezr` (`ap-northeast-1`, PostgreSQL 17.12)

---

## 1. Executive Summary & Deployment Identity

- **Architecture:** Next.js 16.4.6 (App Router, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5) + Supabase SSR (`@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.119.2) + Zod 4.6.7 + OpenAI SDK 7.65.0 + PWA (`public/sw.js`).
- **Deployment Identity (Verified via HTTP probe):**
  - `https://martproductfortest.vercel.app/` and `/login` return `HTTP/1.1 200 OK` with `Server: Vercel` and `X-Vercel-Id: bom1::iad1::...` (Edge `bom1` Mumbai -> Compute `iad1` US East).
  - `Content-Security-Policy` includes `https://gtecmwdczbktpzmtyezr.supabase.co` and `wss://gtecmwdczbktpzmtyezr.supabase.co`.
  - Cold/uncached `GET /` TTFB measured `2.589s`; `GET /login` TTFB measured `1.164s`.
- **Database Status (Verified via read-only Supabase CLI):**
  - `gtecmwdczbktpzmtyezr` is `ACTIVE_HEALTHY` in `ap-northeast-1` (Tokyo).
  - `walg_enabled: true`, `pitr_enabled: false`, `backups: []` (no physical backups).
  - Hosted migrations `00400`–`00800` remain pending (confirmed in `PROJECT_MEMORY.md`).
- **Baseline Local Verification:**
  - `npm run typecheck`: **FAIL** (2 TS errors in `components/admin-inventory.tsx:47` from missing `onManual` prop on `InventoryVoice`).
  - `npm run build`: **FAIL** (same TS errors).
  - `npm run lint`: **PASS**
  - `npm test` (`tests/isolated-migrations.mjs`): **PASS**
  - `npm audit --omit=dev`: **PASS** (0 vulnerabilities)

---

## 2. Prioritized Findings Table

| ID | Severity | Area | Summary | Status |
| --- | --- | --- | --- | --- |
| **VOI-01** | **Critical** | Voice / Vercel | No AI provider key configured on Vercel -> `/api/voice/preview` fails at `providerConfig("STT")` with `503 AI_NOT_CONFIGURED` | Confirmed |
| **BLD-01** | **Critical** | Build / TS | `components/admin-inventory.tsx:47` passes `onManual` to `InventoryVoice` which lacks `onManual` prop -> breaks `typecheck` & `build` | Confirmed |
| **PERF-01** | **Critical** | Infra / Latency | Vercel compute runs in `iad1` (US East) while Supabase is in `ap-northeast-1` (Tokyo) & users in India (`bom1`) -> cross-Pacific DB latency on every SSR/API call | Confirmed |
| **VOI-02** | **High** | Voice / Vercel | `/api/voice/preview` lacks `export const maxDuration = 60` (risks 10s Hobby timeout); `InventoryVoice` lacks `AbortSignal.timeout` | Confirmed |
| **BE-03** | **High** | Security / API | `app/api/operations/route.ts:11` only checks `Content-Length` header -> bypassable via `Transfer-Encoding: chunked` | Confirmed |
| **FE-01** | **High** | Performance | Helper search runs 2-roundtrip waterfall (`POST /api/operations` then 2 browser Supabase queries) with no typeahead or debounce | Confirmed |
| **FE-02** | **High** | Performance | `useOrderUpdates` double-fetches on mount + `SUBSCRIBED` + 20s polling + post-mutation full refresh | Confirmed |
| **FE-03** | **High** | Performance | Every route uses `force-dynamic` with no `loading.tsx` skeletons and no login pending indicator | Confirmed |
| **UX-01** | **High** | UX / Helper | Voice vs Search hidden behind mode toggle; multi-step confirmation before adding to basket | Confirmed |
| **UX-03** | **High** | UX / Biller | 3-column counter gated on `xl:`; high click count to finalize & print; no Claim/Finalize/Print shortcuts | Confirmed |
| **UX-04** | **High** | UX / Admin | All inventory actions (Add Stock, Set Stock, Change Price, Alias, Edit) crowded onto `/admin`; no dedicated Sales view | Confirmed |
| **DB-01** | **Medium** | Database | `OR strpos(...) > 0` in `match_inventory_products` prevents GIN trigram index usage at 1k–10k SKUs | Confirmed |
| **DB-02** | **Medium** | Database | `admin_inventory` / `admin_inventory_filtered` use `strpos(...) > 0` causing full per-store scan on search | Confirmed |
| **VOI-03** | **Medium** | Voice / Errors | Unconditional `response.json()` masks non-JSON `413`/`502`/`504` platform errors as generic network failure | Confirmed |
| **VOI-04** | **Medium** | Voice / Upload | `HelperVoicePreview` lacks 3.9 MiB client-side audio size guard | Confirmed |
| **VOI-05** | **Medium** | Voice / Audio | `lib/ai-provider.ts:99` regex `/^(audio\/\|video\/webm$)/i` rejects `video/webm;codecs=opus` | Confirmed |
| **VOI-07** | **Medium** | Voice / UX | `Retry-After` header discarded by UI on `429` rate limit | Confirmed |
| **VOI-08** | **Medium** | Voice / Errors | Unmapped `SUPABASE_NOT_CONFIGURED`/`DATABASE_ERROR`/`MULTIPART_REQUIRED`; mic `NotFoundError`/`NotReadableError` collapsed; multi-match prompt unclear | Confirmed |
| **VOI-09** | **Medium** | Voice / UX | `VoiceRecorder` `quick` mode hides `Retry transcription` on transient errors, forcing re-recording | Confirmed |
| **BE-01** | **Medium** | Backend / Auth | `proxy.ts` runs `getClaims()` on every matched route even without auth cookies; `staffSession()` bypasses React `cache()` | Confirmed |
| **BE-02** | **Medium** | Backend / Auth | `signIn()` runs `signInWithPassword` -> `getStaff` waterfall; `/billing` loads queue client-side after hydration | Confirmed |
| **BE-04** | **Medium** | Security / CSRF | `sameOrigin()` allows missing `Origin` header and ignores protocol / `x-forwarded-host` | Confirmed |
| **BE-05** | **Medium** | Security / Auth | Implicit negative role checks in `app/api/operations/route.ts:30-36` instead of explicit allowlist | Confirmed |
| **BIL-01** | **Medium** | Billing / Perf | `BillingCounter` recreates browser Supabase client and re-fetches 51 invoices on every `orders` Realtime event | Confirmed |
| **BIL-02** | **Medium** | Billing / State | `BillingCounter.refresh()` reads stale `selected`/`order` closures across `await` and parses `localStorage` inside `refresh()` | Confirmed |
| **BIL-03** | **Medium** | Billing / Errors | `orderRequest()` unconditional `response.json()` misclassifies `413`/`502`/`504` as `NETWORK_ERROR` | Confirmed |
| **FE-04** | **Medium** | Performance | 15s `setClock` re-renders entire `BillingCounter`; `editQuantity` writes `localStorage` synchronously per keystroke | Confirmed |
| **FE-05** | **Medium** | Bundle | Missing `next.config.*` (`optimizePackageImports`) and no `dynamic()` splitting for secondary admin views | Confirmed |
| **FE-06** | **Medium** | PWA | `public/sw.js` uses `cache: "no-store"` on all navigations and does not cache `/_next/static/*` assets | Confirmed |
| **UX-02** | **Medium** | UX / Helper | Drafts identified only by UUID prefix (`#ABCD1234`); 0 drafts requires tapping `New order` before Voice/Search appears | Confirmed |
| **A11Y-01** | **Medium** | Accessibility | Multiple inputs, buttons, and checkboxes across login, admin, billing, and install banner are `<44px` (`min-h-11`) | Confirmed |
| **A11Y-02** | **Medium** | Localization | UI labels/buttons/statuses are English-only outside helper voice hints | Confirmed |
| **DB-03..07** | **Low/Info** | Database | `match_inventory_products` brand+name query gap (`DB-03`), missing `stock_movements(store_id, created_at desc)` index (`DB-04`), empty-string `p_brand`/`p_category` (`DB-05`), multi-store alias index note (`DB-06`), `private.operations` retention (`DB-07`) | Confirmed |
| **BE-06..07** | **Low** | Backend | `databaseFailure()` null `code` guard (`BE-06`); `'unsafe-inline'` CSP baseline (`BE-07`) | Confirmed |
| **BIL-04..05** | **Low** | Billing | Stale `invoiceId` banner on order switch (`BIL-04`); 80mm thermal SKU `break-all` missing (`BIL-05`) | Confirmed |
| **DOC-01..02** | **Low** | Docs | `docs/API_CONTRACT.md` missing `brand` filter and lists old order lifecycle (`finalized`) | Confirmed |

---

## 3. Detailed Findings by Domain

### Voice Pipeline (`VOI-01` – `VOI-10`)
- **VOI-01 (Critical):** `app/api/voice/preview/route.ts:76-77` -> `lib/ai-provider.ts:98-101` -> `lib/ai-provider.ts:45-67`. Without `GROQ_API_KEY` / `XAI_API_KEY` / `OPENAI_API_KEY` in Vercel env vars, `providerConfig("STT")` returns `null`, causing `503 AI_NOT_CONFIGURED`.
- **VOI-02 (High):** `app/api/voice/preview/route.ts` has no `maxDuration` export; `lib/ai-provider.ts:20` uses `20_000` ms per stage (STT + Extraction = up to 40s), exceeding Vercel's 10s default function timeout. `components/inventory-voice.tsx:113` lacks `AbortSignal.timeout`.
- **VOI-03 (Medium):** `app/(staff)/helper/voice-preview.tsx:92` and `components/inventory-voice.tsx:117` call `await response.json()` before checking content-type or `response.ok`.
- **VOI-04 (Medium):** `app/(staff)/helper/voice-preview.tsx:76-83` omits the `3.9 * 1024 * 1024` byte client guard present in `components/inventory-voice.tsx:105`.
- **VOI-05 (Medium):** `lib/ai-provider.ts:99` checks `/^(audio\/|video\/webm$)/i` which rejects `video/webm;codecs=opus`.
- **VOI-06 (Info):** Groq `whisper-large-v3-turbo` and `openai/gpt-oss-20b` (`strict: true` `json_schema`) are verified against official Groq documentation (free tier: 20 RPM, 2,000 RPD, 25 MB max audio, FLAC/MP3/M4A/MPEG/MPGA/OGG/WAV/WEBM).
- **VOI-07 (Medium):** `Retry-After` header returned at `app/api/voice/preview/route.ts:54` is ignored by client UIs.
- **VOI-08 (Medium):** `components/inventory-model.ts:56-72` omits `SUPABASE_NOT_CONFIGURED`, `DATABASE_ERROR`, and `MULTIPART_REQUIRED`. `components/voice-recorder.tsx:101-102` collapses `NotFoundError`, `NotReadableError`, and `SecurityError`. Multi-candidate matches lack an explicit disambiguation banner.
- **VOI-09 (Medium):** `components/voice-recorder.tsx:153` hides `"Retry transcription"` in `quick` mode when `error` is set.
- **VOI-10 (Low):** Transcript is read-only; unit mismatch clears quantity without showing spoken amount; dual loading banners render during upload.

### Backend, Auth & Billing (`BE-01` – `BE-08`, `BIL-01` – `BIL-06`)
- **BE-01 (Medium):** `proxy.ts:36` runs `getClaims()` on every request; `lib/inventory-api.ts:19` passes `supabase` to `getStaff(supabase)`, bypassing React `cache()`.
- **BE-02 (Medium):** `app/login/actions.ts:15-17` runs sequential `signInWithPassword` -> `getStaff`; `app/(staff)/billing/page.tsx:10-14` waits for `getStaff()` before querying store timezone, and `BillingCounter` fetches orders client-side after hydration.
- **BE-03 (High):** `app/api/operations/route.ts:11,16` checks `content-length` header only, which can be bypassed by `Transfer-Encoding: chunked`.
- **BE-04 (Medium):** `lib/inventory-api.ts:25-31` `sameOrigin()` returns `true` if `Origin` is absent and ignores protocol/`x-forwarded-host`.
- **BE-05 (Medium):** `app/api/operations/route.ts:30-36` uses negative role checks instead of an explicit operation-to-role allowlist.
- **BE-06 (Low):** `lib/inventory-api.ts:37` calls `code.startsWith("22")` without null-guarding `code`.
- **BIL-01 (Medium):** `lib/billing-client.ts:57,61` triggers double `reload()` on mount + `SUBSCRIBED`; `billing-counter.tsx:131-145` creates a new browser client and re-fetches 51 invoices on every `orders` event.
- **BIL-02 (Medium):** `billing-counter.tsx:118,166-169` reads `selected`/`order` across `await` and initializes `localStorage` inside `refresh()`.
- **BIL-03 (Medium):** `lib/billing-client.ts:39-48` throws `NETWORK_ERROR` on non-JSON HTTP error responses.
- **BIL-04 (Low):** `billing-counter.tsx:231-258` does not clear `invoiceId` when selecting another order.
- **BIL-05 (Low):** `app/(staff)/billing/invoices/[id]/page.tsx:61` lacks `break-all` on `item.sku_code` for 80mm thermal rolls.

### Frontend, UX & Performance (`FE-01` – `FE-06`, `UX-01` – `UX-04`, `A11Y-01` – `A11Y-03`)
- **PERF-01 (Critical):** Vercel probe confirms `iad1` compute (`X-Vercel-Id: bom1::iad1::...`) talking to Tokyo `ap-northeast-1` Supabase (`gtecmwdczbktpzmtyezr`). Adding `preferredRegion` (`sin1` / `hnd1`) in `vercel.json` / route handlers will eliminate cross-Pacific hops.
- **FE-01..06, UX-01..04, A11Y-01..03:** Documented with exact line references in `docs/UX_IMPROVEMENT_REPORT.md` and `docs/PRODUCTION_PERFORMANCE_REPORT.md` as fixes are applied.

### Database (`DB-01` – `DB-07`)
- Core RLS, SKU uniqueness, `finalize_invoice` locking order, `price_token`, and `private.operations` idempotency are verified sound.
- `DB-01` (`000300#L81-84`), `DB-02` (`000300#L25-31`, `000800#L26-32`), `DB-03` (`000300#L71-94`), `DB-04` (`000100#L128`), and `DB-05` (`000800#L23-24`) are documented for the next authorized database maintenance window (production migrations are NOT altered here because hosted backups/PITR are unavailable).
