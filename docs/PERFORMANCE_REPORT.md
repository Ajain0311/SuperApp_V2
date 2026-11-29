# Phase 6.2 performance report

## Phase 7 voice-first customer workflow update (2026-11-29)

The canonical production URL is `https://martproductfortest.vercel.app/`. Anonymous root probes returned HTTP 200 in five samples; one request timed out at 11.0 s and successful requests took 1.84–10.45 s from that workstation. The Vercel response identifiers showed `bom1::iad1`; that is edge/request routing evidence, not an authenticated application benchmark. No signed-in search, billing, voice, or browser waterfall was captured in that earlier pass (`8cbd5b1`).

The helper loads a store-scoped authenticated catalogue in memory when the complete active catalog contains at most 200 products. Local matching adds no network round trip; database results remain authoritative for price and stock. Catalogs over that limit use the prior server search. An isolated JavaScript fixture benchmark of the local matcher (500 runs per query) measured p95 0.003–0.006 ms for 8 products, 0.155–0.221 ms for 1,000, 0.643–0.764 ms for 5,000, and 1.415–1.422 ms for 10,000. The 1,000–10,000 results characterize the matcher only; those sizes are not enabled in the client cache. These numbers exclude catalogue loading, network, browser rendering and automation.

Customer text and mobile fields use reusable `FieldMic` controls and the `DICTATE_FIELD` endpoint. That endpoint runs STT + deterministic Indian English normalization and invokes lightweight script normalization only if non-Latin output occurs. Existing live English voice timings remain in `PROJECT_MEMORY.md`.

### Pre-rescue live Vercel baseline (`bc23958` / `8cbd5b1` on `bom1::iad1`)

- **Authenticated waterfall probe (`probe-waterfall.mjs`, `bom1::iad1`):**
  - Cold/first `HELPER` login: `/login` `4,599 ms`, submit `POST /login` -> `/helper` URL commit `10,431 ms`, interactive ready `21,451 ms` (delayed by unrequested `GET /?_rsc` prefetch taking `10,061 ms`).
  - Warm logins: `HELPER` submit->URL `36,817 ms` (including a `33,053 ms` cold/remote `GET /helper` lambda), `ADMIN` `8,267 ms` (`8,295 ms` ready, spawning 4 concurrent `/_rsc` prefetches), `BILLER` `8,275 ms` (`8,295 ms` ready).
- **Live UAT timings (`live-uat-v2.mjs`):**
  - Helper local search (`"Rice"`): `24 ms`; cart add: `43 ms`.
  - Live `DICTATE_FIELD` probe (`test-speech.wav`): `200 OK`, Groq STT `567.6 ms` (`Server-Timing: stt;dur=567.6`), `7,079 ms` total request.
  - Biller invoice finalization: `3,913 ms`.
- **Latency rescue fixes applied:** skipped duplicate `proxy.ts` `getClaims()` on `/api/*` and `POST /login`; skipped `getStaff()` on `/login` without `sb-` cookies; wrapped `createSupabaseServerClient()` in React `cache()`; parallelized `stores` read in `/billing`; disabled eager `<Link prefetch={false}>` across `StaffLayout` and `/admin`; enforced permanent Roman/Latin Indian English normalization (`lib/voice-field.ts`, `lib/ai-provider.ts`, `app/api/voice/preview/route.ts`); removed manual language dropdowns in voice UIs; and added stale-fill sequence guards in `FieldMic`.

The implementation was tested with the 9-migration isolated PGlite fixture, go-live lifecycle checks, regression guards, Indian English voice normalization checks, TypeScript, ESLint, production build (`23` static JS chunks, `1,128,941` bytes raw), and production dependency audit (`0` vulnerabilities). The hosted migration ledger reports 9/9 migrations, including `20261129000900`.

### Post-rescue live Vercel benchmarks (`6cdd6a7` on `bom1::iad1`)

- **Cold/first `HELPER` login:** `/login` `2,547 ms`, submit `5,442 ms`, interactive ready `6,966 ms` (`-67.5%` vs `21,451 ms` baseline; `0` `/_rsc` prefetches).
- **Warm login (4 runs: `ADMIN`, `BILLER`, `HELPER` ×2):** submit median **`3,083 ms`**, p95 **`3,638 ms`**; interactive ready median **`3,877 ms`**, p95 **`4,496 ms`** (`-53%` to `-89%` vs `8,295–39,694 ms` baseline).
- **3-worker concurrent helper local search & cart:** search **`51–88 ms`**, cart add **`89–99 ms`**; manual language selector count `0`.
- **Live Groq voice (`whisper-large-v3-turbo` / `openai/gpt-oss-20b`):** `DICTATE_FIELD` STT server duration **`218.9–754.1 ms`**, normal total **`2,204–3,806 ms`** (down from `7,079 ms`; one network outlier `76,145 ms` with `stt;dur=218.9 ms`); `CREATE_ORDER` (`2 packets Basmati Rice`) **`5,366 ms`** (`voice;dur=1,112.0 ms`, `match;dur=1,429.1 ms`), matched `DEMO-RICE-1KG`; zero non-Latin/Urdu/Devanagari scripts emitted across all 8 clips.
- **Invoice finalization (`FINALIZE_INVOICE`):** **`2,413 ms`** (down `-38%` from `3,913 ms`), digital bill navigation **`2,783 ms`** (`88bde811-2fdf-441f-ac71-d17cbfab324e`).

## Scope and method

Measurements used a local production build and local development server in mobile browser emulation (390 x 844, touch enabled, 4x CPU throttle). They do not represent hosted Supabase, production Vercel edge latency, real device hardware, or configured AI providers. No production database or credentials were used.

## Measurements

| Flow | Development | Production | Target | Result |
| --- | ---: | ---: | ---: | --- |
| Login, first request after process start | 13,509 ms | 2,699 ms | initial under 2 s | Missed locally; production was 80% faster than development |
| Login, warm navigation median | 664 ms | 190 ms | warm under 300 ms | Production met target; 71% faster |
| Login, warm navigation sample p95 | 932 ms | 200 ms | warm under 300 ms | Production met target; 79% faster |
| Login, warm TTFB median | 166 ms | 18 ms | n/a | Production was 89% faster |
| Login, warm TTFB sample p95 | 380 ms | 26 ms | n/a | Production was 93% faster |
| Helper cart arithmetic, 100 lines | n/a | 0.050 ms median / 0.112 ms p95 | local under 100 ms | Met in isolated computation |
| Exact SKU match, 10,000 synthetic SKUs | n/a | 49.9 ms median / 66.8 ms p95 | search under 200 ms | Met in isolated PGlite |
| Product-name match, 10,000 synthetic SKUs | n/a | 99.2 ms median / 105.6 ms p95 | search under 200 ms | Met in isolated PGlite |
| Admin text filter, 10,000 synthetic SKUs | n/a | 87.1 ms median / 90.7 ms p95 | search under 200 ms | Met in isolated PGlite |
| Signed-in helper product search, warm | n/a | 180 ms median / 227 ms sample p95 | search under 200 ms | Median met; sample p95 narrowly missed |
| Signed-in helper cart add, warm | n/a | 122 ms median / 183 ms sample p95 | local under 100 ms | Missed under emulation; no network calls |

The production browser run loaded five script resources per navigation; development loaded fourteen. Development timings are not release performance and should not be used to assess hosted users.

The signed-in synthetic development fixture measured 3,244 ms from login submit to helper navigation. Its first product search took 1,030 ms; each warm search used `/api/operations` followed by product and inventory reads. Seven cart-add interactions made no network calls. React rendering and physical-device paint costs were not separately profiled.

## Root cause and applied optimization

Protected routes render both the staff layout and the page, each of which can call `getStaff()`. Before this change that issued separate `getClaims` and `profiles` reads during the same server render.

`lib/auth.ts` now uses React request-scoped `cache` only for the zero-argument server-component lookup. The explicit-client path used by API routes and login actions remains uncached. This preserves role checks, RLS, proxy token refresh, and request isolation while reducing duplicate profile lookups from two to one per protected server render: a 50% reduction in that known duplicate work. No cross-user private-data cache is introduced.

## Database results

The isolated authenticated PGlite fixture seeded 10,000 products, inventory rows, and aliases, then ran `ANALYZE`. Fuzzy product-name search becomes less selective when many products share prefixes: `%` can use the trigram condition, but combining it with `strpos()` causes a full candidate check. No database migration was created because no native representative-data benchmark demonstrated that an additional index safely improves this workload.

Candidate indexes for later native PostgreSQL measurement are recent stock movements by store/time and pending billing orders by store/submission time. They must be validated with `EXPLAIN ANALYZE` on isolated representative PostgreSQL data before adoption.

## Voice, Realtime, and hosted limitations

The application exposes Server-Timing for voice stages, but no provider credential is authorized for Phase 6.2. Audio preparation, upload, transcription, extraction, matching, and preview timings are therefore not available; no paid provider or model was activated. Hosted Supabase latency, helper-to-biller delivery, invoice-finalization latency, network waterfall, LCP, INP, CLS, and low-end physical Android results also remain unmeasured.

Realtime currently refreshes on mount, subscription confirmation, events, focus, online, and a 20-second fallback. The signed-in fixture observed six initial reads because mount and subscription confirmation both refreshed. It is functionally resilient but can cause duplicate refreshes; coalescing needs a hosted representative trace before modification to avoid losing the startup race protection.

## Regression evidence

- `npm run typecheck` passed.
- `npm test` passed: all eight migrations plus isolated idempotent invoice and exactly-once stock deduction checks.
- `npm run build` passed.
- Existing local Phase 4 migration, native PostgreSQL concurrency, and mocked API/integration fixtures passed before this scoped change.

## Remaining bottlenecks and next measurements

1. Measure signed-in dashboard, product search, cart, inventory mutation, invoice finalization, and Realtime on a hosted isolated store.
2. Capture browser performance entries under representative 4G and a physical low-end Android device.
3. Use voice Server-Timing with authorized test audio and evaluate Hindi/Hinglish accuracy before changing models or prompts.
4. Measure native PostgreSQL query plans at 1,000, 5,000, and 10,000 realistic SKUs before adding indexes.
