# Release checklist

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Source build | PASS | Fresh `npm ci` and `npm run build` completed with the cross-platform Node compatibility launcher |
| Static checks and dependency audit | PASS | Fresh TypeScript, ESLint, diff validation, isolated fixtures and npm audit reported no vulnerabilities in Phase 6.1 |
| GitHub Actions CI | CONFIGURED | Clean install, static checks, isolated PGlite migration fixture and production build; no production credentials or Supabase connection |
| Database transaction and concurrency checks | PASS | Isolated PostgreSQL and PGlite fixtures |
| Role and route authorization | PASS | Local database and browser fixtures |
| Production Supabase migration history and backup | BLOCKED | Project gtecmwdczbktpzmtyezr is active, but CLI reports no physical backup and PITR disabled |
| Hosted Phase 3 and 4 migrations | BLOCKED | Read-only schema probe found lifecycle, invoice settings, store settings and dashboard objects absent |
| Staff provisioning | PASS | Five authorized dummy accounts authenticate as one admin, one biller and three helpers |
| Live AI transcription and extraction | BLOCKED | Requires selected provider credentials and isolated audio tests |
| Vercel HTTPS deployment | BLOCKED | No local Vercel project configuration, CLI or deployment environment |
| Production smoke tests | NOT EXECUTED | Run after deployment with isolated data |
| Android and iOS PWA installation | USER VERIFICATION REQUIRED | Requires real devices |
| Thermal and A4 printing | USER VERIFICATION REQUIRED | Requires target printers |
| Backup restore rehearsal | BLOCKED | Requires verified backup artifact and isolated restore target |
