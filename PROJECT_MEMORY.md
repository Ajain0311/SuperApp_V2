# superapp_v2 project memory

## Project identity and objectives

Build a single-shop **stock-free, voice-first retail billing PWA** using a configured product-and-price catalogue. Permanent objective: catalogue configuration + worker voice billing + digital invoice. This is **not** an inventory management system. Binding contract: `docs/STOCK_FREE_BILLING_PIVOT.md`. The architect owns this file and consolidates specialist handoffs.

## User-approved requirements

- Owner configures products once: category, optional subcategory, name, optional brand, variant, selling price, selling unit (`kg`/`l`/`pc`/`pouch`/`packet`), optional voice aliases, active flag. No stock quantity, opening stock, min stock, restock, reconcile, or stock movement UX on the active path.
- Three mobile workers bill independently on their phones. Primary CTA is **Bill** → immutable digital invoice → **New Bill**. No customer name/mobile/notes required.
- Hindi, English, Hinglish, and Mewari-influenced Hindi voice add-to-bill with Roman-script Indian English output (no language picker). Whisper default `language=hi` + regional retail prompt. Auto-add only when local match is unique; otherwise Heard + Proposed pick list. Spoken prices (`70 wala`) are identity hints; catalogue price is sole authority. Store-specific Mewari names use `product_aliases` (`language: local`). Never invent products or prices. Do not claim Mewari fixed without real native recordings.
- Server-authoritative catalogue prices, exact decimal INR math, idempotent `CREATE_DIRECT_BILL` (retries must not duplicate invoices). AI output passes through server validation before mutations.
- Legacy inventory tables / queue `FINALIZE_INVOICE` stock deduction may remain unused for compatibility; do not drop production data.

## Current development phase

**Simple catalogue + voice + print-slip billing** on `main`. Persist **only product configuration**. Helper: search/speak **only configured items** → basket → **Print bill** (ephemeral client slip, **not** saved via `CREATE_DIRECT_BILL`). Voice: utterance → Whisper (`hi`) clean → unique-only local match or Heard/Proposed pick. No bill-history tracking required for the owner workflow.

Migration `20261130001000_stock_free_billing.sql` / ops copy `docs/ops/APPLY_STOCK_FREE_BILLING_HOSTED.sql` — **hosted `create_direct_bill` still must be applied via Supabase SQL Editor** (Bill shows `BILLING_NOT_READY` until then). `.env.local` / `DATABASE_URL` absent in this workspace.

Canonical production application URL: `https://martproductfortest.vercel.app/`. Do not test `martappv2.vercel.app`.

## Technology stack

Next.js App Router, strict TypeScript, Tailwind CSS, shadcn/ui, PWA, Supabase PostgreSQL/Auth/Realtime and Zod. The browser uses MediaRecorder. Server adapters call Groq, xAI, or OpenAI HTTP endpoints. See `package.json` and `package-lock.json` for exact dependency versions.

## Verified workspace root and directory paths

- The active checkout root is `D:/FREELANCER/SuperMarket`.
- Project-scoped roles live under `.codex/agents/`.
- Root holds `AGENTS.md`, `PROJECT_MEMORY.md`, `.gitignore` and `.env.example`.
- Application routes are in `app/`, UI components in `components/`, shared modules in `lib/`, and PWA assets in `public/`.
- Database migrations are in `supabase/migrations/`. Shared contracts and ownership are in `docs/`.

## Operating system and development environment

Windows 10 Pro build 19045, Windows PowerShell 5.1.19041.6456, local timezone offset +05:30. Codex CLI reports ChatGPT login. That session login is separate from the application's OpenAI API credentials.

## Installed tools and dependency versions

Git 2.53.0.windows.2, Codex CLI 0.172.0, Node.js 24.14.1, npm 11.11.0 and Python 3.13.15. pnpm, Yarn, Bun, GitHub CLI, Supabase CLI and Vercel CLI were unavailable on PATH when checked. Direct packages include Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, Supabase JS 2.119.2, Supabase SSR 0.12.7, Zod 4.6.7 and OpenAI 7.65.0. Full exact versions are in the manifest and lockfile.

## Repository and branch information

Project name is `superapp_v2`. Existing GitHub repository is `Ajain0311/SuperApp_V2`. The sole remote branch and default are `main`. Local `main` tracks `origin/main`. Phase 0 is commit `e89ae1d`, Phase 1 is `7241dce`, Phase 2 is `0e5300e`, and Phase 3 is `69e395b`.

## Agent registry and file ownership map

| Agent | Definition | Ownership |
| --- | --- | --- |
| architect | `.codex/agents/architect.toml` | Canonical project memory, shared contracts and integration |
| database | `.codex/agents/database.toml` | Schema, migrations, policies and stock transaction contracts |
| voice_ai | `.codex/agents/voice_ai.toml` | Transcription, intent extraction and matching |
| backend | `.codex/agents/backend.toml` | Server APIs, auth and validation |
| frontend | `.codex/agents/frontend.toml` | PWA views, microphone and correction flows |
| billing | `.codex/agents/billing.toml` | Order lifecycle, billing queue and invoices |
| qa_devops | `.codex/agents/qa_devops.toml` | Validation, build and deployment configuration |

A fresh Codex CLI 0.172.0 prompt-input probe included all seven configuration descriptions. The architect coordinated database, billing, frontend, voice AI, backend and QA/DevOps collaboration workers using the corresponding role instructions. The collaboration tool names workers and lacks a selector for the on-disk custom role. See `docs/TASKS.md` for ownership.

## Database schema and migration status

All nine migrations (`20261128000100` through `20261129000900`) are applied and recorded in `supabase_migrations.schema_migrations` on the hosted Supabase project `gtecmwdczbktpzmtyezr` (`ap-northeast-1`, PostgreSQL 17.12), with external logical JSON backups stored outside the repository at `C:/Users/adity/SuperApp_V2_Backups/` (JSON row export + `auth.users` IDs only; not a physical PostgreSQL/Auth disaster-recovery backup). Hosted RLS, triggers (`invoice_snapshot_settings`, `invoice_customer_snapshot`), `supabase_realtime` `orders` publication, core RPCs (including 5-arg and 6-arg `save_order`), and testing row counts remain intact.

## Supabase project configuration

The authorized project ref is `gtecmwdczbktpzmtyezr`. SuperApp Demo Shop has five verified staff accounts (`owner`, `billing`, `helper1`, `helper2`, `helper3` mapped to `{username}@superapp.local` in `auth.users` and signed in via username or email at `/login`). Passwords were rotated in hosted Supabase Auth and recorded only in gitignored local storage. Hosted Realtime delivery (`orders`) and `save_order` -> invoice workflows were exercised on live Vercel (`https://martproductfortest.vercel.app/`).

## Environment variable and credential registry

Only placeholders belong in root `.env.example`. The authorized local configuration path is `.env.local` in the active checkout. It and the historical staff fixture environment file are absent here. Presence checks found no Next.js Supabase settings, operator database URL, service key, or AI provider keys in the current process or the ignored root `.env`. The table below records the historical Phase 2 workspace.

| Service | Variable | Authorized local path | Status | Purpose | Last verified |
| --- | --- | --- | --- | --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL` | `D:/Projects/SuperApp_V2/.env.local` | Configured | Project URL | 2026-11-28 |
| Supabase | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Configured | Publishable client key subject to RLS | 2026-11-28 |
| Supabase | `SUPABASE_SERVICE_ROLE_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Privileged server operations if required | 2026-11-28 |
| Supabase PostgreSQL | `DATABASE_URL` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Authorized operator migration connection | 2026-11-28 |
| xAI | `XAI_API_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Preferred server-side speech and extraction | 2026-11-28 |
| Groq | `GROQ_API_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Configured locally | Selected transcription and structured extraction | 2026-11-28 |
| OpenAI | `OPENAI_API_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Optional, explicitly selected server-side speech or extraction | 2026-11-28 |

The previous workspace used an ignored local file for Supabase configuration and the server-only Groq setting. Inventory and billing workflows use the staff session and require no privileged key at runtime.

## API endpoints and shared contracts

**Primary (stock-free):** `UPSERT_CATALOGUE_PRODUCT`, `CREATE_DIRECT_BILL` via `POST /api/operations`. Binding contract: `docs/STOCK_FREE_BILLING_PIVOT.md`.

Staff requests also support legacy matching, inventory mutations, `SAVE_ORDER`, `TRANSITION_ORDER`, `REVIEW_ORDER`, `FINALIZE_INVOICE`, and `SET_STAFF_ACCESS`. `GET /api/admin/inventory` serves catalogue listing (stock history soft-fails). `POST /api/voice/preview` returns editable bill previews. See `docs/API_CONTRACT.md` and `docs/BILLING_INTEGRATION.md`.

## AI models and voice processing configuration

`STT_PROVIDER` and `EXTRACTION_PROVIDER` are independently set to `groq` locally. Actual model discovery returned `whisper-large-v3-turbo` for transcription and `openai/gpt-oss-20b` for strict structured extraction. Both endpoints returned HTTP 200. Observed request limits were 2,000 per day for transcription and 1,000 per day for extraction. xAI and OpenAI remain explicit alternatives. Failure handling returns a stable error and never changes provider automatically. Manual product entry uses the authorized registration endpoint. [Groq limits](https://console.groq.com/docs/rate-limits)

xAI documents `grok-voice-transcribe-2.0`, Hindi and English support, and automatic language switching. Published batch STT pricing is USD 0.10 per audio hour, with a published REST limit of 10 requests per second. Actual team limits, remaining quota and Hinglish accuracy are UNKNOWN. [xAI pricing and limits](https://docs.x.ai/developers/models/speech-to-text) · [xAI language support](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text)

xAI documents JSON Schema output on the Responses endpoint and demonstrates it with `grok-4.7`. That example is a documented candidate only. `XAI_EXTRACTION_MODEL` is unset. Account model availability, applicable extraction pricing and usable quota are UNKNOWN. Live authenticated model listing, transcription and structured completion were NOT EXECUTED because the key is missing. [xAI Structured Outputs](https://docs.x.ai/developers/model-capabilities/text/structured-outputs) · [Account model discovery](https://docs.x.ai/developers/rest-api-reference/inference/models) · [Team limits](https://docs.x.ai/developers/rate-limits)

## Deployment configuration and verified URLs

Single permanent Vercel project: `martproductfortest` (`https://martproductfortest.vercel.app/`, confirmed `200 OK` with `gtecmwdczbktpzmtyezr` CSP). Legacy `martappv2` (`https://martappv2.vercel.app/`) returns `404 DEPLOYMENT_NOT_FOUND` (retain until owner approves removal). GitHub origin is `https://github.com/Ajain0311/SuperApp_V2`. Single-environment, zero-code-change go-live strategy is permanent (`docs/GO_LIVE_DATA_RESET.md`).

## Architecture decisions and their reasons

- Keep one project root and the existing Git repository to avoid duplicate workspace structure.
- Establish shared contracts and database invariants before parallel development to prevent incompatible implementations.
- **Stock-free pivot:** primary bill path is `create_direct_bill` (catalogue prices, idempotent operation key, no inventory lock / no `change_stock`). Leave legacy `inventory` / `stock_movements` / queue finalization unused rather than dropping production tables.
- Prefer direct worker **Bill → digital invoice** over the central billing queue for the requested general-store UX; three helpers remain independent.
- Spoken price phrases are product identity, never client price overrides.
- Use one writer for project memory to avoid concurrent edits.
- Treat catalog selling prices as GST-inclusive for invoice calculation unless store settings say otherwise. Snapshot unit price and GST at finalization.

## Completed tasks

Published the Phase 1 foundation. Added Phase 2 MediaRecorder, auth-scoped preview, editable voice confirmation, manual and bulk inventory forms, duplicate review, ranked matching, stock and price actions, aliases, variant correction, low-stock filters and stock movement history. Added a helper order preview and the Phase 3 billing handoff.

Implemented Phase 3 independent helper baskets, manual and voice order input, scoped order history, pending request recovery, a live billing queue, exclusive claims, price review, and printable invoice snapshots. Main application paths are `app/(staff)/helper/`, `app/(staff)/billing/`, `app/(staff)/admin/staff/`, `app/api/operations/route.ts`, and `lib/billing-client.ts`. Admins manage existing helper and biller access and view store audit history. Auth account provisioning remains an operator task.

The lifecycle is `DRAFT → SUBMITTED → PROCESSING → COMPLETED`, with release to `SUBMITTED` and authorized cancellation from nonterminal states. Database functions `save_order`, `transition_order`, `review_order`, and `finalize_invoice` enforce version, price token and claimant guards. The invoice, exact INR totals, stock deduction, and audit write commit together. Configuration adds optional `stores.contact` and `stores.prices_include_tax` with the historical tax-inclusive default. `set_staff_access` updates non-admin staff profiles under store-scoped authorization.

Architect coordinated and integrated. Database owned the lifecycle migrations. Frontend owned the helper workspace. Voice AI owned the voice route, schema, provider and draft preview. Billing and backend independently reviewed invoicing and authorization. QA/DevOps independently exercised database and API integration.

## Tasks in progress

Hindi / Mewari / Hinglish STT accuracy: Whisper `language=hi`, regional prompt, strict unique auto-add, Heard/Proposed UX — code landed; consented real Mewari speech-eval suite still open.

## Pending tasks

- Collect consented native Mewari / Hindi / Hinglish phone mic clips and fill `docs/handoffs/qa-speech-eval-udaipur.md` expected transcript/product/qty rows. Do not claim Mewari fixed until those pass.
- Apply `20261130001000_stock_free_billing.sql` to hosted Supabase after verified backup + `DATABASE_URL` + explicit approval (print-slip path does not need `create_direct_bill`; keep for optional digital Bill).
- Restore `.env.local` and run authenticated Android Chrome / PWA UAT on `https://martproductfortest.vercel.app/`.
- Confirm Vercel production deploy after push.
- CSV import remains deferred. Legacy inventory UI cleanup (dashboard low-stock tiles) can follow.

## Known bugs and failed approaches

The initial Next.js build failed because npm initialization set CommonJS. Switching the root package to ESM fixed the observed module-format error.

## Testing results

Phase 0 checks passed for the seven TOML files, shared rules and secret protections. Phase 1 passed ESLint, strict TypeScript, a production build, local production HTTP smoke, PWA asset and offline checks, voice schema checks, and consistency of all eight application RPC calls with SQL and documentation. A development startup check with public Supabase configuration served the enabled staff sign-in form.

Embedded PostgreSQL applied both migrations and passed normalized SKU uniqueness, barcode collision, stock ledger and reconciliation, idempotent retries, price isolation, exact and fuzzy matching, role and store isolation, order version checks, GST totals, exactly-once stock deduction and rollback on insufficient stock. Hosted Auth sign-in, Realtime, true multi-connection contention and OpenAI provider calls were NOT EXECUTED.

The provider update passed ESLint, TypeScript and the production build. Mocked HTTP checks passed for independent provider selection, language hints, invalid structured output, rate-limit delay, timeout and no automatic fallback. Live AI and hosted manual product submission were NOT EXECUTED.

Phase 2 ESLint, TypeScript and production build passed. Embedded PostgreSQL passed bulk atomicity and replay, 500 g and 0.5 kg duplicate handling, shared-alias ambiguity, variant and package filters, identity audit, and RLS. Hosted Supabase passed catalogue reads, bulk registration and idempotent replay, concurrent intentional restocks with a concurrent retry, ledger verification, and helper write denial.

Groq passed live STT with synthesized English audio and live structured extraction for English, Hindi, and Hinglish example text. Mobile Chromium passed hosted admin login, catalogue search and history, helper authorization, simulated microphone capture, editable mocked previews, cancel reset, missing-AI manual fallback and retry-safe bulk confirmation. Mocked adapter checks passed for invalid responses, rate limits and explicit provider selection.

A production-mode mobile Chromium run passed the full recording-to-save path using synthesized audio as the microphone source. Live Groq preview and hosted registration both returned 200 after manual correction. The generated development SKU was `SKU-8EBC945A054E96FC9F15B576`, with opening stock of 30 pieces.

Phase 3 TypeScript, ESLint, and the production build passed. On local Node 22.11, the build used `NODE_OPTIONS=--experimental-require-module` so Tailwind could load an ESM dependency in its worker. The production HTTP smoke test returned 200 for sign-in and redirected unauthenticated requests from helper, billing, invoice and staff admin routes to sign-in.

All six migrations passed in isolated PGlite. Fixture checks covered independent orders, submission replay, claim/release/cancel, unauthorized and cross-store access, changed prices, exact inclusive and exclusive tax totals, receipt contact snapshots, stock shortfall rollback, immutable invoice reads, and staff access auditing. A disposable PostgreSQL 17.12 instance separately passed three overlapping helper submissions, competing claims, same-key concurrent invoice finalization, and two invoices contending for the same stock. The stock race left one invoice, one sale movement and two of the original five units. PostgreSQL logical replication emitted order inserts and updates for the Supabase publication.

Mocked API and Realtime-hook checks passed for origin and role enforcement, RPC serialization, stock and price conflicts, initial load, event refresh, reconnect, and retry with the original payload. Browser-independent basket and voice checks covered manual entry, separate drafts, packaged and loose quantities, decimal rounding, ambiguous and unavailable matches, mixed voice actions, database prices, and missing-provider fallback.

## Current blockers

Hosted validation requires authorized Supabase app settings, a migration connection, and isolated staff accounts. Live voice requires the selected provider key. Phase 3 migrations, hosted Realtime, live speech, and physical receipt printing have not been exercised on the hosted setup.

## User preferences and important instructions

Use only `main`, preserve existing work, avoid unnecessary scaffolding, and favor simple reliable implementation. Follow the commit, push, test artifact and deployment rules in AGENTS.md. Stop after Phase 3.

## Next recommended action

Restore the authorized development configuration and run a three-helper, one-biller hosted smoke test before the Phase 5 pilot deployment.

## Timestamped session history

### Stock-free voice billing pivot (2026-11-30)

- Architect documented `docs/STOCK_FREE_BILLING_PIVOT.md`, updated AGENTS.md, ARCHITECTURE, API/VOICE/BILLING contracts, TASKS, README, and all seven `.agents/skills/*/SKILL.md` for the permanent stock-free objective.
- **Actual parallel specialists:** database, backend, voice-ai, frontend, billing (five concurrent); then QA.
- Database: additive `20261130001000_stock_free_billing.sql` (`subcategory`, pouch/packet units, `upsert_catalogue_product`, `create_direct_bill`, `admin_catalogue_filtered`). PGlite PASS; hosted NOT applied.
- Backend: Zod + operations wiring with `p_operation_key` (architect fixed initial `p_key` mismatch).
- Voice: `lib/voice-quantity.ts`, catalogue price-identity matching, non-blocking stock assess.
- Frontend: admin `components/catalogue/**`, helper Bill UX without customer/stock gates.
- Billing: `lib/bill-pricing.ts`, `createDirectBill`, invoice New Bill / HELPER invoice view.
- QA: isolated migrations, bill-pricing, voice tests, typecheck, lint, build, audit PASS; browser UAT NOT RUN (no `.env.local`).
- User authorized commit + push to `main` after local verification (2026-11-30).

### Phase 4 pilot integration

- Architect integrated the blue retail theme, scoped role navigation, sign-out storage cleanup, online status, and PWA install guidance. The service worker caches only `public/offline.html`. The app manifest uses standalone mode and existing 192 px and 512 px icons.
- Signing out with a pending order request requires confirmation before clearing the retry copy. Store settings validate time zones in both the application and database, and views fall back to Asia/Kolkata for values the browser cannot display.
- Frontend improved helper draft, product search, and voice controls. Billing refined the billing queue and invoice printing. Database implemented the scoped settings and owner metrics migration. Backend reviewed authorization and local recovery. Voice AI verified the provider and matching route with mocks. QA/DevOps ran isolated database and browser checks.
- `/admin/dashboard` shows exact daily INR totals in the configured store timezone, pending orders, catalogue counts and recent activity. `/admin/settings` saves store name, contact, address, optional GSTIN, invoice text, timezone and default print format. INR is the supported currency. New invoices snapshot the settings.
- `20261128000700_store_settings.sql` adds the settings and dashboard RPCs. `20261128000800_inventory_brand_filter.sql` adds paginated admin catalogue brand filtering. Apply both after the Phase 3 migrations.
- Voice preview reports separate voice and product matching durations through its `Server-Timing` header. Signed-in hosted latency and actual provider latency remain unmeasured.
- Thirteen mocked voice assertions passed for timing, ambiguous SKU selection, catalogue pricing, missing credentials, rate limits and timeouts. Live provider and voice restocking browser checks remain open.
- TypeScript, ESLint, production build and diff checks passed. PGlite applied all eight migrations and verified store settings authorization, dashboard totals, brand filters and invoice snapshot preservation. Native PostgreSQL passed simultaneous helper submissions, competing claims, concurrent replay, stock contention and rollback, and logical publication events.
- An additional isolated database fixture verified admin registration, duplicate registration preserving original price and stock, restock replay, helper restock denial, and ambiguous package matching.
- Playwright with an isolated Supabase fixture passed sign-in, role redirects and logout for five simultaneous sessions. Three helpers submitted independent orders after simulated microphone denial and manual variant selection. The biller received all three via simulated Realtime, claimed and finalized one, and triggered both print formats without another mutation.
- Production Chromium smoke passed at 390×844, 820×1180 and 1440×900. It verified protected redirects, the manifest and icon dimensions, service worker control, public-only offline caching and reconnect. Chrome's persistent profile reported zero installability errors.
- Playwright also verified that a helper can edit a draft offline, reload after reconnect and send it explicitly without an offline mutation. A single mocked local development search took 886 ms. The offline draft screenshot is `mobile-helper-offline.png`.
- Screenshots and local QA scripts are ignored under `node_modules/.phase3-db-qa/phase4-screens/`. The helper basket, bill review, invoice, admin dashboard and settings were captured. Cold concurrent Next.js development compilation and mock product search took 7,556–7,612 ms from search to visible results. Production search throughput was not measured.
- Phase 4 has no commit or deployment. The authorized `.env.local` was absent at integration. Hosted migration and pilot validation require the approved environment. Android and iOS home screen installation, physical microphone use and thermal printing still require real devices.

### Phase 5 release audit

- GitHub main was verified and Phase 4 was published as e5188ce before Phase 5 work began.
- Read-only Supabase CLI authentication identified the authorized active project gtecmwdczbktpzmtyezr in ap-northeast-1. The CLI reports no physical backup and PITR disabled. No migration, data or hosted configuration was changed.
- Root .env.local is absent. Presence-only checks found no configured Supabase browser settings, database URL, AI provider credential, provider selection, or Vercel configuration in the permitted locations and process environment. Vercel CLI is unavailable.
- Phase 5 local audit passed TypeScript, ESLint, a production build, dependency audit with zero reported vulnerabilities, all eight isolated migrations, native concurrency and mocked API/provider checks. Production headers set CSP with the configured Supabase HTTPS and WebSocket origins when configuration is present, plus frame, MIME, referrer and permissions protections. Operations reject declared JSON bodies over 1 MiB.
- Release documents are README.md, docs/DEPLOYMENT.md, docs/USER_GUIDE.md, docs/ADMIN_GUIDE.md, docs/TEST_REPORT.md, docs/BACKUP_AND_RECOVERY.md, docs/KNOWN_ISSUES.md, docs/RELEASE_CHECKLIST.md, and docs/PHYSICAL_UAT.md.
- Production deployment is blocked pending a verified backup, remote migration ledger, Supabase environment values, selected AI provider credentials and an authorized Vercel project. Physical devices and printers remain user verification required.

### Phase 6 credential recovery

- The user explicitly authorized inspection of D:/FREELANCER/SuperMarket/env.download and D:/FREELANCER/SuperMarket/env.staff-dummy. The public URL and anon key were verified against project gtecmwdczbktpzmtyezr and imported into the ignored root .env.local. Dummy passwords were not imported.
- The five authorized dummy accounts passed live hosted sign-in and active profile role checks. Results were one ADMIN, one BILLER and three HELPER accounts.
- A read-only hosted REST schema probe found Phase 3 lifecycle columns, Phase 4 invoice and store settings columns and owner_dashboard unavailable. Hosted migrations 00400 through 00800 are pending.
- Supabase CLI authentication is present. Vercel CLI, project configuration and environment settings are absent. Provider keys and operator database access remain unavailable. The project backup CLI reported no physical backups and PITR disabled.
- Fresh local static checks, isolated database fixtures and dependency audit passed. A fresh production build is blocked before application compilation by the installed `@tailwindcss/node` package requiring ESM-only `magic-string` from CommonJS; it reproduces with Node 22.11, 22.12 and 24. No release candidate commit or deployment was created.

### Phase 6.1 build recovery

- A clean `npm ci` reproduction confirmed the lockfile resolves `@tailwindcss/node` 4.3.5 and ESM-only `magic-string` 1.4.5. During Next PostCSS evaluation the former uses CommonJS `require`, which fails unless Node enables its ESM-require compatibility behavior.
- `scripts/build.mjs` launches the existing Next build with `NODE_OPTIONS=--experimental-require-module`, including its child worker processes. This is cross-platform and retains the current Tailwind 4, security, inventory and billing configuration.
- Added tracked `tests/isolated-migrations.mjs` using PGlite and the `pg_trgm` extension. It applies all eight migrations in an in-memory database, verifies key public schema objects and Realtime orders publication, then verifies idempotent invoice finalization and exactly-once stock deduction without connecting to Supabase.
- Added `.github/workflows/ci.yml` for `main` pushes and pull requests. It pins Node 22.11.0 and uses `npm ci`, typecheck, lint, the isolated test and the production build without credentials or a production database connection.
- Fresh clean verification passed `npm ci`, TypeScript, ESLint, `npm test`, `npm run build` and `npm audit` (zero vulnerabilities). Local Phase 4 migrations, native PostgreSQL concurrency and mocked integration fixtures also passed.

### Phase 6.2 performance diagnosis

- Local mobile-emulated production login measured 190 ms median and 200 ms sample p95 warm navigation, versus 664 ms median and 932 ms p95 in development. First request after server start measured 2,699 ms production and 13,509 ms development. These are local measurements, not hosted LCP or real-device metrics.
- Isolated 10,000-SKU PGlite measurements remained under the 200 ms search target: exact SKU p95 66.8 ms, product-name p95 105.6 ms, and admin text filter p95 90.7 ms. Shared prefixes make fuzzy search low-selectivity; no unproven index migration was added.
- Request-scoped React memoization now deduplicates zero-argument `getStaff()` calls within a server render while preserving explicitly supplied API/login clients. This removes one duplicate profile lookup where layout and protected page both authenticate, without caching private data across users.
- Voice/provider, hosted Supabase, physical mobile, LCP/INP/CLS, signed-in Realtime and invoice latency remain blocked by authorized hosted configuration or real device access. See docs/PERFORMANCE_REPORT.md for measured evidence and next steps.
- A synthetic signed-in mobile-emulation fixture measured warm helper search at 180 ms median and 227 ms sample p95; cart additions were local-only at 122 ms median and 183 ms p95 including automation overhead. Startup issued six reads because the mount and Realtime subscription confirmation both refresh. Preserve that correctness behavior until a hosted trace supports safe coalescing.

### Production performance rescue

- GitHub records the repository homepage as https://martappv2.vercel.app and a successful Vercel status for c3a94ca, but timestamped public probes to `/` and `/login` returned Vercel `DEPLOYMENT_NOT_FOUND`. Scoped aliases redirect to team SSO. The active retail deployment, function region, runtime logs, environment and valid production workflow timings are therefore unverified.
- Supabase project gtecmwdczbktpzmtyezr is listed by the Supabase CLI as `ACTIVE_HEALTHY` in Tokyo (`ap-northeast-1`). A Mumbai-origin Auth health probe measured 2,272 ms first request and 846 ms median warm, but this is not a signed-in query or Vercel-to-database measurement.
- Source audits preserve authorization and transaction safety. Auth/profile/RPC stage timing, voice batch deduplication, and Realtime refresh coalescing require a valid authorized deployment trace before changing behavior. No production services, migrations, provider calls, or deployment config were changed. See docs/PRODUCTION_PERFORMANCE_REPORT.md.

### Latest hosted setup

- Applied both Phase 1 SQL migrations to the hosted Supabase project over verified TLS. Created SuperApp Demo Shop with one admin, one biller and three helpers. Verified password sign-in and the active profile role for all five accounts through the public client.
- Temporary account passwords are stored only in the ignored local `.env.staff-dummy` file. Hosted Realtime and the Vercel login UI were not exercised in this session.
- Seeded six `DEMO-` SKUs with opening stock through the hosted owner session. Submitted sample order `604bbc77-8edc-4dcc-9483-3b4c6883f172`. Verified the helper session could read all six SKUs and the biller session could read the submitted order. The order remains unfinalized.
- Applied the Phase 2 workflow migration over verified TLS. Hosted integration checks created development SKU `DEMO-QA-1FBB24E9` to verify concurrent stock writes and the ledger.

- 2026-11-28 16:12 +05:30. Architect initialized Phase 0 files and recorded the verified environment and remote baseline.
- 2026-11-28 +05:30. Architect verified the repository structure, role syntax, and credential protections. Phase 0 files are local on main.
- 2026-11-28 16:42 +05:30. Architect consolidated Phase 1 verification, configured public Supabase settings and verified hosted Auth health. Hosted migrations and staff provisioning are pending.
- 2026-11-28 16:49 +05:30. Architect added independent AI provider settings, xAI and opt-in OpenAI adapters, and admin manual registration. Live xAI activation is pending credentials and quota verification.
- 2026-11-29 18:10 +05:30. Architect migrated `.codex/agents/*.toml` to `.agents/skills/superapp-*/SKILL.md`, coordinated 5 parallel Antigravity specialist audits, fixed `AdminInventory`/`InventoryVoice` TypeScript build failure, hardened voice pipeline (`maxDuration=60`, `video/webm;codecs=opus`, non-JSON error handling, `Retry-After`, mic error specificity, `quick` retry), improved Helper/Biller/Login UX & performance (`vercel.json` `hnd1` region, `next.config.mjs`, `loading.tsx`, debounced typeahead, auto-draft, 3-col `lg:` counter, `sw.js` static caching, `readBoundedJson`, `sameOrigin` hardening), and added `tests/regression.mjs`. Hosted Vercel still requires AI provider env vars (`GROQ_API_KEY`, etc.) and hosted Supabase migrations `00400`–`00800` remain pending backup/approval.
- 2026-11-29 18:38 +05:30. Architect adopted permanent single-environment zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`), verified zero hardcoded runtime business data, confirmed `martproductfortest` as recommended single Vercel project (`martappv2` returns `404 DEPLOYMENT_NOT_FOUND`), fixed Vercel build compatibility (removed `vercel.json` `regions` Hobby blocker and guarded `--experimental-require-module` in `scripts/build.mjs`), and added `tests/go-live-lifecycle.mjs`.
- 2026-11-29 19:57 +05:30. Database & Architect verified `000100`–`000300` on `gtecmwdczbktpzmtyezr`, captured a recoverable logical backup and restore-verified + dry-ran `000400`–`000800` in isolated PGlite, then applied `000400`–`000800` in chronological order to `gtecmwdczbktpzmtyezr` and recorded all 8 migrations in `supabase_migrations.schema_migrations`. Verified RLS, triggers, realtime publication, existing test data intact, and rolled-back E2E SQL workflow (`owner_dashboard`, `admin_inventory_filtered`, `match_inventory_products`, `save_order`, `transition_order`, `review_order`, `finalize_invoice`).
- 2026-11-29 20:35 +05:30. QA & Architect preserved logical JSON backup outside repo (`C:/Users/adity/SuperApp_V2_Backups/gtecmwdczbktpzmtyezr-logical-backup-2026-11-29.json`; JSON row export + `auth.users` IDs only, not a full PostgreSQL physical/Auth disaster-recovery backup). Completed live UAT on `https://martproductfortest.vercel.app/` (`hnd1` Tokyo): live Groq voice (`/api/voice/preview` `200 OK`, `voice;dur=1768.5ms`, `match;dur=1111.3ms`, `5713ms` total on spoken WAV `"2 packets basmati rice"` -> matched `DEMO-RICE-1KG`), Helper mobile search (`4968ms`) & local cart (`36–95ms`), Biller claim & invoice finalization (`2936ms`, invoice `8e8617c7-4daf-42f0-aa8d-174848b42fd9`, `₹425.00`), and Admin dashboard live update (`Sales today ₹425.00`, `Invoices today 1`, `SALE -2.000`, `SALE -1.000`).
- 2026-11-29 21:16 +05:30. Architect, Database, Frontend, Voice AI, and Backend verified username-based login (`{username}@superapp.local` in `auth.users`, `/login` username field, all 5 accounts verified via Supabase Auth), fixed `react-hooks/set-state-in-effect` lint error in `app/(staff)/helper/helper-orders.tsx` (`ManualSearch`), captured external pre-`000900` logical JSON backup (`C:/Users/adity/SuperApp_V2_Backups/gtecmwdczbktpzmtyezr-logical-backup-2026-11-29-pre000900.json`), dry-ran and applied `20261129000900_order_customer.sql` cleanly (`9/9` migrations recorded on `gtecmwdczbktpzmtyezr`), and passed `typecheck`, `lint`, `test` (`isolated-migrations` 9/9, `go-live-lifecycle`, `regression`), and `build`.
- 2026-11-29 follow-up. The authorized Supabase migration ledger independently confirmed 9/9 applied. Helper search now uses an authenticated in-memory catalogue only for complete active catalogs up to 200 items; larger catalogs and local misses retain server search, with database-authoritative prices and stock. `FieldMic` was added beside manual helper product search. Isolated local matcher p95 was 0.003–0.006 ms (8 products), 0.155–0.221 ms (1,000), 0.643–0.764 ms (5,000), and 1.415–1.422 ms (10,000); larger sizes characterize the matcher and are not enabled in the client cache. `npm test`, typecheck, lint, production build and production dependency audit passed. Audit found zero vulnerabilities. Public production HTTP returned 200 in four probes and timed out once; no authenticated production flows, current Hindi/Hinglish audio, or Vercel environment values were verified. The GitHub Vercel status URL uses project slug `martappv2`, so exact custom-domain binding still requires Vercel access. See updated performance reports for limits and measurements.
- 2026-11-29 22:50 +05:30. Architect, Backend, Voice AI, Frontend, Billing, and QA/DevOps executed Final Stabilization & Latency Rescue on `https://martproductfortest.vercel.app/`: diagnosed `X-Vercel-Id: bom1::iad1` function routing and live `ES256` JWKS/`getClaims()` + `<Link>` RSC prefetch waterfalls (`GET /?_rsc` `10,061 ms` on Helper mount; 4 concurrent prefetches on Admin mount); eliminated duplicate `proxy.ts` `getClaims()` on `/api/*` and `POST /login`; added `hasAuthCookie` skip on `/login`; memoized `createSupabaseServerClient()` with React `cache()`; parallelized `stores` lookup on `/billing`; added `prefetch={false}` on `StaffLayout`/`admin` links; enforced Permanent Indian English Voice Policy (`AGENTS.md`, `VOICE_CONTRACT.md`, `.codex/agents/voice_ai.toml`, `.agents/skills/superapp-voice-ai/SKILL.md`, `lib/voice-field.ts`, `lib/voice-contract.ts`, `lib/ai-provider.ts`, `app/api/voice/preview/route.ts`) accepting Indian English/Hindi/Hinglish automatically without language selectors and normalizing all visible transcripts, extractions, and dictated fields to Roman/Latin Indian English + standard digits (`0-9`) only (`hasUnsupportedScript` rejection + single fallback LLM normalization only when Whisper emits non-Latin scripts); hardened `FieldMic` against stale cross-order fills (`requestSeq`); and added `tests/voice-normalization.mjs`. Passed `typecheck`, `lint`, `npm test` (4 suites), `npm audit` (0 vulnerabilities), and `npm run build` (`23` JS chunks, `1,128,941` bytes raw). Committed and pushed as `6cdd6a7` (`verify` CI passed). Live post-deploy UAT on `https://martproductfortest.vercel.app/` (`bom1::iad1`): cold Helper login ready `6,966 ms` (`-67.5%`), warm login submit median `3,083 ms` / p95 `3,638 ms`, ready median `3,877 ms` / p95 `4,496 ms`; live Groq `DICTATE_FIELD` STT `218.9–754.1 ms`, total `2,204–3,806 ms` normal (zero non-Latin/Urdu/Devanagari scripts across 8 spoken clips, 1 network outlier `76,145 ms`); `CREATE_ORDER` `5,366 ms` matched `DEMO-RICE-1KG`; 3 concurrent helpers (`helper1` Rahul Sharma, `helper2` Priya Nair, `helper3` Vikram Patel) submitted isolated orders cleanly (`51–88 ms` search, `89–99 ms` cart); Biller finalized `Rahul Sharma` in `2,413 ms` (`88bde811-2fdf-441f-ac71-d17cbfab324e`, digital bill rendered in `2,783 ms`). Remaining platform constraint: Vercel Functions remain in `iad1` until switched to `hnd1` via Vercel Dashboard.
- 2026-11-29 23:40 +05:30. Architect, Voice AI, Frontend, and Billing implemented Real-Time Inventory-Aware Voice Assistant without DB migrations: upgraded `lib/helper-search.ts` (`syncHelperCatalogue`, `liveInventorySuggestions`, `assessStock`) for progressive <1 ms local matching on interim speech (`"Amul"` -> `"Amul milk"` -> `"Amul Taaza 500ml"` -> `2 pc`), basket-aware stock validation (`Requested` vs `Available` + `In basket`), and `Out of stock` prevention; streamed browser `SpeechRecognition` (`en-IN`) alongside `MediaRecorder` in `components/voice-recorder.tsx`, skipping redundant Groq STT in `app/api/voice/preview/route.ts` when finalized browser transcript is clean while preserving Groq audio fallback; hoisted single store catalogue sync in `app/(staff)/helper/helper-orders.tsx` (`syncDraftProducts`, stale-sync warning banner) wired into the single `useOrderUpdates` channel (`lib/billing-client.ts`) listening for `orders` `COMPLETED` Realtime events and empty `catalogue_changed` broadcasts from `components/inventory-model.ts` & `app/(staff)/billing/billing-counter.tsx`.

### Hindi / Mewari / Hinglish STT accuracy (2026-12-04)

- Architect orchestrated Voice AI / Frontend / Backend / Database / Billing / QA work with exclusive ownership reuse.
- Voice AI: Groq Whisper now receives `language=hi` from helper billing; regional retail STT prompt (Hindi/Mewari-influenced/Hinglish); `raw_transcript` preserved beside Roman `transcript` on DICTATE_FIELD; deterministic synonym expansions in `lib/voice-field.ts`; no per-command extra LLM.
- Frontend: Heard + Proposed notice; unique-only auto-add (`best.length === 1`); `hi-IN` live SpeechRecognition hint in quick mode; hide audio replay chrome in quick billing.
- Backend: existing auth/store isolation, rate limits, Server-Timing preserved; no default persistence of recordings.
- Database: confirmed `product_aliases.language` includes `local` for store-specific Mewari names; no schema change required; no inventory reintroduction.
- Billing: catalogue prices authoritative; ambiguous rice/oil/mix-dal stay pick-list under unique-only gate.
- QA: `docs/handoffs/qa-speech-eval-udaipur.md` checklist; automated voice gates updated. **Mewari NOT claimed fixed** until consented native clips pass.
