# Phase 6.2 performance report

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
