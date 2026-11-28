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

Phase 0 establishes agent infrastructure, operating rules, credential placeholders and persistent memory. Application development awaits the Phase 1 master prompt.

## Technology stack

Approved stack is Next.js, TypeScript, Tailwind CSS, shadcn/ui, PWA, Supabase PostgreSQL/Auth/Realtime, Browser MediaRecorder, OpenAI speech-to-text, LLM structured output, PostgreSQL fuzzy matching, Vercel and Git. Framework and SDK versions are PENDING.

## Verified workspace root and directory paths

- Root is `D:/Projects/SuperApp_V2`.
- Project-scoped roles live under `.codex/agents/`.
- Root holds `AGENTS.md`, `PROJECT_MEMORY.md`, `.gitignore` and `.env.example`.
- Application, database and deployment directories are PENDING.

## Operating system and development environment

Windows 10 Pro build 19045, Windows PowerShell 5.1.19041.6456, local timezone offset +05:30. Codex CLI reports ChatGPT login. That session login is separate from the application's OpenAI API credentials.

## Installed tools and dependency versions

Git 2.53.0.windows.2, Codex CLI 0.172.0, Node.js 24.14.1, npm 11.11.0 and Python 3.13.15. npm is available for Phase 1. pnpm, Yarn, Bun, GitHub CLI, Supabase CLI and Vercel CLI were unavailable on PATH when checked. Application dependencies are NOT CONFIGURED.

## Repository and branch information

Project name is `superapp_v2`. Existing GitHub repository is `Ajain0311/SuperApp_V2`. The sole remote branch and default are `main`. Local `main` tracks `origin/main`. The Phase 0 baseline is `dc68bcf`.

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

Exact Phase 1 code paths and exclusive edit assignments are PENDING. Codex role files inherit session defaults for model and permissions.

## Database schema and migration status

NOT CONFIGURED. The database agent defines schema and migration contracts before dependent work.

## Supabase project configuration

NOT CONFIGURED. Project ref, region, Auth and Realtime settings are UNKNOWN.

## Environment variable and credential registry

Only placeholders belong in root `.env.example`. The authorized local configuration path is `D:/Projects/SuperApp_V2/.env.local`. Remote secret-manager paths are PENDING.

| Service | Variable | Authorized local path | Status | Purpose | Last verified |
| --- | --- | --- | --- | --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Project URL | 2026-11-28 |
| Supabase | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Public client key subject to RLS | 2026-11-28 |
| Supabase | `SUPABASE_SERVICE_ROLE_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Privileged server operations if required | 2026-11-28 |
| OpenAI | `OPENAI_API_KEY` | `D:/Projects/SuperApp_V2/.env.local` | Missing | Server-side speech and structured extraction | 2026-11-28 |

The local file was absent and all four variables were absent from the checked process environment. No credential values were read.

## API endpoints and shared contracts

PENDING Phase 1 architecture and database contracts.

## AI models and voice processing configuration

NOT CONFIGURED. Speech-to-text and structured extraction models are PENDING. Use hosted APIs and browser recording. Custom model training is outside MVP scope.

## Deployment configuration and verified URLs

Vercel targeting is approved. Project, deployment configuration and deployed URLs are NOT CONFIGURED. GitHub origin is `https://github.com/Ajain0311/SuperApp_V2`.

## Architecture decisions and their reasons

- Keep one project root and the existing Git repository to avoid duplicate workspace structure.
- Establish shared contracts and database invariants before parallel development to prevent incompatible implementations.
- Keep all inventory mutations on authorized transactional server paths to protect stock and billing integrity.
- Use one writer for project memory to avoid concurrent edits.

## Completed tasks

Inspected the workspace and environment. Added seven agent definitions, shared rules, environment placeholders, ignore protections and this memory.

## Tasks in progress

None.

## Pending tasks

Await Phase 1 instructions. Then establish application structure, shared API and database contracts, concrete agent ownership, and authorized Supabase, OpenAI and deployment configuration as needed.

## Known bugs and failed approaches

No application exists to test. Live custom-agent discovery is PENDING a new session check.

## Testing results

Phase 0 checks passed for all seven TOML files, documented agent keys, shared-memory instructions, workspace structure, empty credential placeholders, credential registry, and Git ignore rules. The installed CLI reports multi-agent support. Live discovery and launch remain PENDING. Application tests are PENDING Phase 1 implementation.

## Current blockers

Phase 1 requires the next master prompt. Service credentials and hosted project settings are missing and will be needed for integrations.

## User preferences and important instructions

Use only `main`, preserve existing work, avoid unnecessary scaffolding, and favor simple reliable implementation. Follow the commit, push, test artifact and deployment rules in AGENTS.md. Stop after Phase 0.

## Next recommended action

Open a fresh Codex session in this workspace to verify role discovery, then provide the Phase 1 master prompt.

## Timestamped session history

- 2026-11-28 16:12 +05:30. Architect initialized Phase 0 files and recorded the verified environment and remote baseline.
- 2026-11-28 +05:30. Architect verified the repository structure, role syntax, and credential protections. Phase 0 files are local on main.
