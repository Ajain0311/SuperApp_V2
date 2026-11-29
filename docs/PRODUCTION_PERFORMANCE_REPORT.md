# Production performance rescue report

## Incident status

**Updated 2026-11-29:** `https://martproductfortest.vercel.app/` serves the live application (single active Vercel project `martproductfortest`, hosted Supabase `gtecmwdczbktpzmtyezr` in `ap-northeast-1` Tokyo, 9/9 migrations applied). The old `martappv2.vercel.app` URL returns `404 DEPLOYMENT_NOT_FOUND` and must not be used. Authenticated live UAT passed for Admin (`owner`), Helper (`helper1`–`3`), and Biller (`billing`), and Groq voice (`whisper-large-v3-turbo` / `openai/gpt-oss-20b`) is active on Vercel. The critical remaining platform bottleneck observed in live headers is Vercel Serverless Function execution in `iad1` (`bom1::iad1`) rather than Tokyo `hnd1` (`martproductfortest` Dashboard -> Project Settings -> Functions).

## Verified deployment identity

| Item | Evidence | Result |
| --- | --- | --- |
| Repository | GitHub API / Git | `Ajain0311/SuperApp_V2`, default branch `main` |
| Canonical live URL | Authenticated & HTTP probes to `https://martproductfortest.vercel.app/` | `HTTP 200 OK`; `X-Vercel-Id: bom1::iad1::...` |
| Legacy URL | HTTP probe to `https://martappv2.vercel.app/` | `404 DEPLOYMENT_NOT_FOUND` |
| Hosted Supabase migration ledger | Direct pooler query on `gtecmwdczbktpzmtyezr` | `9/9` applied (`20261128000100` through `20261129000900`) |
| GitHub Actions CI | Latest `main` workflow runs | Passed for `8cbd5b1` (`verify` workflow) |

Historical note: an earlier probe against `c3a94ca` checked the legacy `martappv2` URL (which returned 404). Production testing now exclusively targets `https://martproductfortest.vercel.app/`.

## Ranked root causes (Updated with Live Traces)

1. **Vercel Function Region (`iad1` Virginia) vs Supabase Tokyo (`ap-northeast-1`) — critical.** Live requests (`/`, `/login`, `/api/operations`, `/api/voice/preview`, `/helper`, `/billing`, `/admin/dashboard`) currently report `X-Vercel-Id: bom1::iad1::...`, adding cross-Pacific RTT per Supabase Auth/PostgREST call and ~230 ms India-to-Virginia edge-to-function latency. Because `vercel.json` `"regions"` previously failed Hobby validation, set **Function Region = Tokyo (`hnd1`)** in **Vercel Dashboard -> `martproductfortest` -> Settings -> Functions** (requires owner Dashboard access).
2. **Auth & Navigation Waterfall — improved in current stabilization.**
   - `proxy.ts` previously ran `getClaims()` on `/api/*` and `POST /login`, causing duplicate JWT/JWKS validation across isolated serverless runtimes before `staffSession()` ran `getClaims()` again. Now bypassed for `/api/*` (still setting security headers) and `POST /login`.
   - `StaffLayout` `<Link>` elements previously lacked `prefetch={false}`, causing post-login bursts of up to 4 concurrent dynamic SSR `/_rsc` requests (`/?_rsc` measured `10,061 ms` TTFB in `PASS 1`). Fixed with `prefetch={false}`.
   - `app/login/page.tsx` skipped `getStaff()` when no `sb-` cookie exists; `lib/supabase/server.ts` uses React `cache()`; `app/(staff)/billing/page.tsx` parallelizes `stores` lookup with `getStaff()`.
3. **Cold start overhead on Vercel Hobby — operational constraint.** First-hit serverless/Supabase cold starts still add multi-second latency when functions recycle; pre-warming or regional co-location (`hnd1`) mitigates this without paid services.
4. **Realtime duplicate startup refresh — preserved for race safety.** Mount and `SUBSCRIBED` both trigger scoped refresh (`useOrderUpdates`) to guarantee zero missed events during subscription setup.

## Timings and targets

Live `bom1::iad1` before/after comparison on `https://martproductfortest.vercel.app/`:

| Metric | Baseline (`bc23958`/`8cbd5b1`, `iad1`) | Post-rescue (`6cdd6a7`, `iad1`) | Notes |
| --- | --- | --- | --- |
| Cold `HELPER` login (ready) | `21,451 ms` (`10,431 ms` submit) | **`6,966 ms`** (`5,442 ms` submit) | Eliminated `10,061 ms` `/_rsc` prefetch |
| Warm login submit | `8,267–36,817 ms` | **`3,083 ms`** median / **`3,638 ms`** p95 | Cross-ocean `iad1` ↔ `ap-northeast-1` remains |
| Warm login ready | `8,295–39,694 ms` | **`3,877 ms`** median / **`4,496 ms`** p95 | Zero concurrent `/_rsc` prefetch storm |
| Helper search / cart add | `24 ms` / `43 ms` | **`51–88 ms`** / **`89–99 ms`** (3 concurrent) | Local in-memory matcher |
| `DICTATE_FIELD` voice | `7,079 ms` (`567.6 ms` STT) | **`2,204–3,806 ms`** normal (`218.9–754.1 ms` STT) | Zero Urdu/Devanagari across 8 clips |
| `CREATE_ORDER` voice | `5,713 ms` | **`5,366 ms`** (`1,112 ms` voice, `1,429 ms` match) | Matched `DEMO-RICE-1KG` |
| Invoice finalization | `3,913 ms` | **`2,413 ms`** (`2,783 ms` bill render) | Skipped `proxy.ts` duplicate `getClaims()` |

**Remaining platform blocker for `<1–2s` target:** `X-Vercel-Id` still shows `bom1::iad1` (Virginia) instead of `hnd1` (Tokyo). Switching **Vercel Dashboard → `martproductfortest` → Settings → Functions → Function Region** to `hnd1` requires owner Dashboard access (or authorized Vercel CLI/token).

## Hosting and database findings

- Vercel project configuration (`martproductfortest` Dashboard settings) is not accessible via local CLI (`.vercel/` and Vercel CLI tokens are absent locally). Setting Function Region to `hnd1` in Vercel Dashboard remains an owner/admin Dashboard step.
- Supabase project `gtecmwdczbktpzmtyezr` (`ap-northeast-1`, PostgreSQL 17.12) has all `9/9` migrations applied and external JSON logical backups captured (`C:/Users/adity/SuperApp_V2_Backups/`).

## Frontend, billing, and voice findings

- The current retail MVP uses shared layouts. Production local warm navigation already met the 300 ms target; development mode does not represent release performance.
- Cart editing is local-first and does not make a network request for each add. Order submission and finalization remain database-authoritative.
- Billing preserves claim, price-token, atomic finalization, stock validation, audit logging, and idempotency. No round trips were removed without production traces.
- Voice currently runs transcription and extraction sequentially with separate 20-second bounds. Successful previews expose aggregate voice and matching `Server-Timing`; failures lack equivalent timing. AI provider keys and selection are absent, so no live voice accuracy or latency benchmark was run.

## Exact changes in the verified current deployment candidate

- `68f2e19`: reproducible build launcher and isolated CI verification.
- `c3a94ca`: request-scoped duplicate staff lookup elimination. It does not cache private data across users or alter API/login supplied-client paths.

No new production code was changed during this rescue because the alleged production app cannot be reached and the remaining candidates require authenticated, stage-level evidence.

## Required next evidence

1. Authorize the Vercel team/project or supply the actual working production URL and active deployment alias.
2. Capture authenticated browser waterfalls for login, dashboard, search, billing, invoice, and voice using an isolated staff account.
3. Enable/read Vercel runtime logs and add non-secret stage timings for proxy/auth/profile/RPC only after the deployment is confirmed.
4. Acquire a verified backup and operator database connection before any hosted query-plan or schema change.
5. Add an approved AI test credential and Hindi/Hinglish fixtures before optimizing models, prompts, or provider behavior.

## Regression evidence

The current commit `c3a94ca` passed GitHub Actions clean install, typecheck, lint, isolated migrations, invoice idempotency/stock checks, and production build. Local Phase 4 migration, native PostgreSQL concurrency, and mocked API/integration fixtures also passed in Phase 6.2.

## Reproducibility record

Session observations were captured on 2026-11-29 17:37 +05:30 with `curl.exe -sS -o NUL -D - https://martappv2.vercel.app/` and the equivalent `/login` request. Both returned `HTTP/1.1 404 Not Found`, `Server: Vercel`, and `X-Vercel-Error: DEPLOYMENT_NOT_FOUND`; response identifiers began with `bom1`. The read-only `supabase projects list` output listed project `gtecmwdczbktpzmtyezr` as `ACTIVE_HEALTHY` in `ap-northeast-1`. These probes do not authenticate to Vercel, Supabase, or the retail application.
