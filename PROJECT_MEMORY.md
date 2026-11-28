# superapp_v2 project memory

## Project identity and objectives

Build a single-shop voice-first inventory and billing PWA. The target is a functional MVP within two days of development. The architect owns this file and consolidates specialist handoffs.

## User-approved requirements

- Three mobile helpers, one desktop billing counter, and an owner/admin interface. Synchronize separate customer orders in real time.
- Support Hindi, English and Hinglish voice commands for single and bulk product registration, restocking, reconciliation, pricing and customer order creation. Allow variant disambiguation, manual correction and confirmation.
- Give each product variant and packaging size a unique SKU. Repeated registration must never add stock. Restocking explicitly adds stock. Reconciliation explicitly replaces quantity.
- Use database-controlled prices, printable invoices, role-based access and an auditable stock movement history.
- Finalized sales deduct stock exactly once. Retries and concurrent operations must never duplicate stock movements or invoices. AI output passes through server validation and authorization before mutations.

## Current development phase

Phase 1 local foundation is complete. Hosted migration and end-to-end authorization verification are pending. Phase 2 will wire the retail workflows and voice pipeline after the next master prompt.

## Technology stack

Next.js App Router, strict TypeScript, Tailwind CSS, shadcn/ui, PWA, Supabase PostgreSQL/Auth/Realtime, Zod and OpenAI SDK. Phase 2 will wire browser recording, speech recognition and structured output. See `package.json` and `package-lock.json` for exact direct and transitive dependency versions.

## Verified workspace root and directory paths

- Root is `D:/Projects/SuperApp_V2`.
- Project-scoped roles live under `.codex/agents/`.
- Root holds `AGENTS.md`, `PROJECT_MEMORY.md`, `.gitignore` and `.env.example`.
- Application routes are in `app/`, UI components in `components/`, shared modules in `lib/`, and PWA assets in `public/`.
- Database migrations are in `supabase/migrations/`. Shared contracts and ownership are in `docs/`.

## Operating system and development environment

Windows 10 Pro build 19045, Windows PowerShell 5.1.19041.6456, local timezone offset +05:30. Codex CLI reports ChatGPT login. That session login is separate from the application's OpenAI API credentials.

## Installed tools and dependency versions

Git 2.53.0.windows.2, Codex CLI 0.172.0, Node.js 24.14.1, npm 11.11.0 and Python 3.13.15. pnpm, Yarn, Bun, GitHub CLI, Supabase CLI and Vercel CLI were unavailable on PATH when checked. Direct packages include Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, Supabase JS 2.119.2, Supabase SSR 0.12.7, Zod 4.6.7 and OpenAI 7.65.0. Full exact versions are in the manifest and lockfile.

## Repository and branch information

Project name is `superapp_v2`. Existing GitHub repository is `Ajain0311/SuperApp_V2`. The sole remote branch and default are `main`. Local `main` tracks `origin/main`. Phase 0 was committed locally as `e89ae1d`, based on the empty remote baseline `dc68bcf`. Phase 1 remains in the local working tree.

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

Core schema and inventory RPCs are in `supabase/migrations/20261128000100_inventory_foundation.sql`. Order, invoicing and billing RPCs are in `supabase/migrations/20261128000200_billing.sql`. See `docs/DATABASE_SCHEMA.md`. Hosted application is PENDING.

## Supabase project configuration

The authorized project ref is `gtecmwdczbktpzmtyezr`. Auth health returned HTTP 200. The Data API reported the app's profiles table as absent from its schema cache. The migration apply, staff provisioning and hosted Realtime are PENDING.

## Environment variable and credential registry

Only placeholders belong in root `.env.example`. The authorized local configuration path is `D:/Projects/SuperApp_V2/.env.local`. Remote secret-manager paths are PENDING.

| Service | Variable | Authorized local path | Status | Purpose | Last verified |
| --- | --- | --- | --- | --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL` | `D:/Projects/SuperApp_V2/.env.local` | Configured | Project URL | 2026-11-28 |
| Supabase | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Configured | Publishable client key subject to RLS | 2026-11-28 |
| Supabase | `SUPABASE_SERVICE_ROLE_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Privileged server operations if required | 2026-11-28 |
| Supabase PostgreSQL | `DATABASE_URL` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Authorized operator migration connection | 2026-11-28 |
| xAI | `XAI_API_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Preferred server-side speech and extraction | 2026-11-28 |
| OpenAI | `OPENAI_API_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Optional, explicitly selected server-side speech or extraction | 2026-11-28 |

The ignored local file contains the two public Supabase configuration values. Privileged credentials provided in conversation need rotation. The app uses the staff session and requires no privileged key for its Phase 1 workflow.

## API endpoints and shared contracts

Staff requests use `POST /api/operations` for product matching, registration, aliases, stock, pricing, order writes and invoice finalization. See `docs/API_CONTRACT.md`. Staff routes are `/helper`, `/billing` and `/admin`.

## AI models and voice processing configuration

`STT_PROVIDER` and `EXTRACTION_PROVIDER` default to `xai` independently. `lib/ai-provider.ts` uses the official `https://api.x.ai/v1` endpoints and validates output with Zod. OpenAI is selectable per stage and requires explicit model configuration. Failed requests return structured errors. No automatic provider fallback or paid retry is enabled. Admin manual product entry uses the regular authorized registration endpoint.

xAI documents `grok-voice-transcribe-2.0`, Hindi and English support, and automatic language switching. Published batch STT pricing is USD 0.10 per audio hour, with a published REST limit of 10 requests per second. Actual team limits, remaining quota and Hinglish accuracy are UNKNOWN. [xAI pricing and limits](https://docs.x.ai/developers/models/speech-to-text) · [xAI language support](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text)

xAI documents JSON Schema output on the Responses endpoint and demonstrates it with `grok-4.7`. That example is a documented candidate only. `XAI_EXTRACTION_MODEL` is unset. Account model availability, applicable extraction pricing and usable quota are UNKNOWN. Live authenticated model listing, transcription and structured completion were NOT EXECUTED because the key is missing. [xAI Structured Outputs](https://docs.x.ai/developers/model-capabilities/text/structured-outputs) · [Account model discovery](https://docs.x.ai/developers/rest-api-reference/inference/models) · [Team limits](https://docs.x.ai/developers/rate-limits)

## Deployment configuration and verified URLs

Vercel targeting is approved. Project, deployment configuration and deployed URLs are NOT CONFIGURED. GitHub origin is `https://github.com/Ajain0311/SuperApp_V2`.

## Architecture decisions and their reasons

- Keep one project root and the existing Git repository to avoid duplicate workspace structure.
- Establish shared contracts and database invariants before parallel development to prevent incompatible implementations.
- Keep all inventory mutations on authorized transactional server paths to protect stock and billing integrity.
- Use one writer for project memory to avoid concurrent edits.
- Treat catalog selling prices as GST-inclusive for the Phase 1 invoice calculation. Snapshot unit price and GST at finalization. Confirm invoice and tax conventions before production use.

## Completed tasks

Committed Phase 0 locally after checking secret protection. Added the application shell, PWA assets, staff authentication, validated operation route, database migrations and Phase 1 documentation.

## Tasks in progress

None.

## Pending tasks

Await Phase 2 instructions. Then connect recording and voice processing, staff workflows, queue subscriptions, catalogue operations and printable invoices. Provision hosted resources only when authorized.

## Known bugs and failed approaches

The initial Next.js build failed because npm initialization set CommonJS. Switching the root package to ESM fixed the observed module-format error.

## Testing results

Phase 0 checks passed for the seven TOML files, shared rules and secret protections. Phase 1 passed ESLint, strict TypeScript, a production build, local production HTTP smoke, PWA asset and offline checks, voice schema checks, and consistency of all eight application RPC calls with SQL and documentation. A development startup check with public Supabase configuration served the enabled staff sign-in form.

Embedded PostgreSQL applied both migrations and passed normalized SKU uniqueness, barcode collision, stock ledger and reconciliation, idempotent retries, price isolation, exact and fuzzy matching, role and store isolation, order version checks, GST totals, exactly-once stock deduction and rollback on insufficient stock. Hosted Auth sign-in, Realtime, true multi-connection contention and OpenAI provider calls were NOT EXECUTED.

The provider update passed ESLint, TypeScript and the production build. Mocked HTTP checks passed for independent provider selection, language hints, invalid structured output, rate-limit delay, timeout and no automatic fallback. Live AI and hosted manual product submission were NOT EXECUTED.

## Current blockers

Hosted migrations need a rotated database credential in an authorized local configuration. Staff account provisioning is required for live sign-in and Realtime. The xAI key and account quota verification are needed before selecting an extraction model. Vercel project configuration is pending deployment authorization.

## User preferences and important instructions

Use only `main`, preserve existing work, avoid unnecessary scaffolding, and favor simple reliable implementation. Follow the commit, push, test artifact and deployment rules in AGENTS.md. Stop after Phase 1.

## Next recommended action

Provide the Phase 2 master prompt. Configure authorized credentials in `.env.local` as integration testing requires.

## Timestamped session history

- 2026-11-28 16:12 +05:30. Architect initialized Phase 0 files and recorded the verified environment and remote baseline.
- 2026-11-28 +05:30. Architect verified the repository structure, role syntax, and credential protections. Phase 0 files are local on main.
- 2026-11-28 16:42 +05:30. Architect consolidated Phase 1 verification, configured public Supabase settings and verified hosted Auth health. Hosted migrations and staff provisioning are pending.
- 2026-11-28 16:49 +05:30. Architect added independent AI provider settings, xAI and opt-in OpenAI adapters, and admin manual registration. Live xAI activation is pending credentials and quota verification.
