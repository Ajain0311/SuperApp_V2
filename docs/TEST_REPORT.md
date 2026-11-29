# Test report

## Passed locally

- TypeScript, ESLint and dependency audit with no production vulnerabilities.
- Eight SQL migrations in isolated PostgreSQL and PGlite.
- Concurrent helper submission, competing claims, idempotent invoice finalization, stock contention rollback, price change protection, RLS and cross-store isolation.
- Browser fixture tests for five role sessions, three independent helper orders, billing claim/finalization, reprint controls, protected routes and logout.
- Chromium PWA checks at mobile, tablet and desktop sizes. The manifest, service worker and public offline fallback passed.
- Mocked voice checks for rate limits, timeout, missing configuration, ambiguity and manual correction.

## Not executed

- Production Supabase, Vercel, HTTPS URL, hosted Realtime, actual AI provider access, real audio, and live staff accounts.
- Browser-driven production inventory mutation.
- Physical phone, microphone, 80 mm printer and A4 printer checks.

## Hosted read-only checks

- The authorized project accepted the five dummy staff accounts with one admin, one biller and three helpers.
- The hosted project does not expose the Phase 3 lifecycle columns, Phase 4 invoice and store setting columns, or the owner dashboard RPC. Migrations are pending.

## Phase 6.1 clean verification

- A clean temporary checkout completed `npm ci`, TypeScript, ESLint, the isolated PGlite migration fixture and the production build without production credentials.
- The dependency boundary is `@tailwindcss/node` requiring ESM-only `magic-string` from CommonJS during PostCSS evaluation. `scripts/build.mjs` supplies Node's compatibility flag to Next and its worker processes without changing application, security, inventory or billing code.
- The tracked PGlite test applies all eight migrations to an in-memory PostgreSQL fixture, verifies required database structures and Realtime order publication, then verifies idempotent invoice finalization and exactly-once stock deduction. It does not connect to Supabase.
- Local regression fixtures also passed all eight migrations, native PostgreSQL concurrency, and mocked API/integration behavior. `npm audit` reported zero vulnerabilities.

## Security

- API origin, staff role and database RLS checks passed in local fixtures.
- Voice uploads stream with a 4 MiB cap. Operations reject declared JSON payloads above 1 MiB.
- Private application responses use no-store caching. The service worker caches only the public offline page.
- Production response headers set CSP, frame denial, MIME sniffing protection, referrer policy and browser permissions policy.
