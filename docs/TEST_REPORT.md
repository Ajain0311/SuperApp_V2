# Test report

## Passed locally

- TypeScript, ESLint, production build and dependency audit with no production vulnerabilities.
- Eight SQL migrations in isolated PostgreSQL and PGlite.
- Concurrent helper submission, competing claims, idempotent invoice finalization, stock contention rollback, price change protection, RLS and cross-store isolation.
- Browser fixture tests for five role sessions, three independent helper orders, billing claim/finalization, reprint controls, protected routes and logout.
- Chromium PWA checks at mobile, tablet and desktop sizes. The manifest, service worker and public offline fallback passed.
- Mocked voice checks for rate limits, timeout, missing configuration, ambiguity and manual correction.

## Not executed

- Production Supabase, Vercel, HTTPS URL, hosted Realtime, actual AI provider access, real audio, and live staff accounts.
- Browser-driven production inventory mutation.
- Physical phone, microphone, 80 mm printer and A4 printer checks.

## Security

- API origin, staff role and database RLS checks passed in local fixtures.
- Voice uploads stream with a 4 MiB cap. Operations reject declared JSON payloads above 1 MiB.
- Private application responses use no-store caching. The service worker caches only the public offline page.
- Production response headers set CSP, frame denial, MIME sniffing protection, referrer policy and browser permissions policy.

