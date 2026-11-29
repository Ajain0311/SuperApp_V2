# Release checklist

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Source build and static checks | PASS | Local Phase 5 regression checks |
| Database transaction and concurrency checks | PASS | Isolated PostgreSQL and PGlite fixtures |
| Role and route authorization | PASS | Local database and browser fixtures |
| Production Supabase migration history and backup | BLOCKED | Project gtecmwdczbktpzmtyezr is active, but CLI reports no physical backup and PITR disabled |
| Staff provisioning | BLOCKED | Requires authorized production Auth setup and isolated accounts |
| Live AI transcription and extraction | BLOCKED | Requires selected provider credentials and isolated audio tests |
| Vercel HTTPS deployment | BLOCKED | No local Vercel project configuration or deployment environment |
| Production smoke tests | NOT EXECUTED | Run after deployment with isolated data |
| Android and iOS PWA installation | USER VERIFICATION REQUIRED | Requires real devices |
| Thermal and A4 printing | USER VERIFICATION REQUIRED | Requires target printers |
| Backup restore rehearsal | BLOCKED | Requires verified backup artifact and isolated restore target |
