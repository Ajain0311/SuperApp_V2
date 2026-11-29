# Production performance rescue report

## Incident status

**Release blocking: the configured public Vercel alias returned no live application for both public probes.** This report distinguishes timestamped session observations from unavailable production metrics. No hosting, database, provider, or deployment configuration was changed.

## Verified deployment identity

| Item | Evidence | Result |
| --- | --- | --- |
| Repository | GitHub API | `Ajain0311/SuperApp_V2`, default branch `main` |
| Current repository commit | Git | `c3a94ca3611bc2f6a56e66efc562d0ef273285e8` |
| Repository homepage | GitHub API | `https://martappv2.vercel.app` |
| Public alias probe | Unauthenticated requests to `/` and `/login` | HTTP 404, `X-Vercel-Error: DEPLOYMENT_NOT_FOUND` for both |
| Vercel status for current commit | GitHub commit status | Success, Vercel dashboard deployment link recorded for `c3a94ca` |
| Scoped Vercel aliases | HTTP probes | Exist but redirect to team Vercel SSO; not benchmarkable without team authentication |
| GitHub Actions build | Run `46260022153` | Passed for `c3a94ca` |

The public alias is served from a Vercel edge identified as `bom1` (Mumbai) only for the 404 response. This does **not** identify the application function region. The successful Vercel status does not prove that the dead public alias points to that deployment.

## Ranked root causes

1. **Deployment alias mismatch or removed deployment — critical.** The advertised production URL cannot serve the retail app, so claims that this alias is slow cannot be reproduced. Establish an active, authorized alias before application tuning or deployment.
2. **Potential India-to-Tokyo service latency — high, unconfirmed for the application.** The authorized Supabase project is `ap-northeast-1` (Tokyo). Mumbai-to-Supabase Auth health measured 2,272 ms first request and 846 ms median of five warm requests. This is endpoint latency only, not signed-in database or function timing.
3. **Authorization waterfall — medium, measured structurally but not timed in production.** Proxy performs claims verification for matched non-static routes; API staff sessions then verify claims and query the active profile before business RPCs. Request-scoped `getStaff` memoization in `c3a94ca` removes duplicated layout/page profile reads. Proxy refresh remains intact.
4. **Voice enrichment fan-out — medium/high for large voice orders, unmeasured live.** A CREATE_ORDER line can issue one matching RPC and two parallel price/stock reads. A hypothetical 100-line payload may create up to 300 database requests in 13 serial batches; any payload cap requires separate validation. No provider credential was used.
5. **Realtime duplicate startup refresh — medium.** Mount and successful subscription both refresh, providing safety against startup races but generating duplicate reads. Do not coalesce without a signed-in production trace.

## Timings and targets

No active public production application was accessible, so there are no valid before/after Vercel workflow timings, LCP, INP, CLS, server-to-database timings, invoice-finalization latency, or production browser waterfalls.

Previously measured local evidence is recorded in `docs/PERFORMANCE_REPORT.md`: production-mode warm navigation 190 ms median / 200 ms sample p95, warm helper search 180 ms median / 227 ms sample p95, and isolated 10k-SKU search p95 67–106 ms. These values must not be represented as deployed Vercel performance.

## Hosting and database findings

- Vercel project link, CLI credentials, runtime logs, deployment environment values, and team authentication are unavailable locally.
- The optimal function region cannot be selected from a 404 edge response. Benchmark an authorized deployment in Mumbai and Tokyo alternatives against Tokyo Supabase before changing region; no paid plan or upgrade is authorized.
- The Supabase CLI listed the authorized project as `ACTIVE_HEALTHY` in `ap-northeast-1`; this is a project-status observation, not a signed-in query or RLS health test. Hosted `EXPLAIN ANALYZE` is deferred by missing operator database access and the production backup policy gate.
- Isolated 10k-SKU PGlite results remained within search targets, but fuzzy shared-prefix matching becomes low-selectivity. Do not add unverified production indexes.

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
