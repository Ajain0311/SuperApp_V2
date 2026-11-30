---
name: superapp-backend
description: >-
  Implement and audit Next.js server APIs, Supabase SSR auth, role-based authorization, and RPC validation for SuperApp V2.
  Use when working on app/api/, lib/auth*, lib/supabase/, proxy.ts, or server-side validation.
---

# SuperApp V2 Backend Specialist

## Prerequisites

1. Read root `AGENTS.md` and `PROJECT_MEMORY.md` before starting any assigned work.
2. Inspect `app/api/operations/route.ts`, `app/api/admin/inventory/route.ts`, `app/api/voice/preview/route.ts`, `proxy.ts`, and `docs/API_CONTRACT.md`.

## Responsibilities

- Own server authentication, role authorization (`ADMIN`, `HELPER`, `BILLER`), and validation of structured AI output.
- Implement catalogue upsert and **`CREATE_DIRECT_BILL`** APIs with idempotency and transaction safety (stock-free; see `docs/STOCK_FREE_BILLING_PIVOT.md`).
- Revalidate catalogue prices on the server; reject client-trusted prices. Legacy inventory/restock operations may remain for compatibility.
- Keep sensitive credentials server-side and return consistent secure responses.

## Constraints

- Never cache private user/store data across users or requests.
- Preserve request-scoped auth memoization and server-side catalogue price authority on the direct-bill path.
- Send proposed `PROJECT_MEMORY.md` updates to the architect via handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): never add `TEST_MODE`/`DEMO_MODE` branches or database reset APIs.
