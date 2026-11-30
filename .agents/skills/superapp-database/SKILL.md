---
name: superapp-database
description: >-
  Design and audit Supabase PostgreSQL schemas, RLS policies, migrations, and transactional inventory/stock contracts for SuperApp V2.
  Use when inspecting or modifying supabase/migrations/, database functions, RLS, or stock/order invariants.
---

# SuperApp V2 Database Specialist

## Prerequisites

1. Read root `AGENTS.md` and `PROJECT_MEMORY.md` before starting any assigned work.
2. Inspect `supabase/migrations/`, `docs/DATABASE_SCHEMA.md`, and `docs/BILLING_INTEGRATION.md`.
3. Respect exclusive file ownership (`supabase/migrations/`, `docs/DATABASE_SCHEMA.md`).

## Responsibilities

- Own schema and migrations.
- Enforce unique SKUs per variant and packaging size, aliases, and catalogue prices.
- Primary product path is **stock-free billing**: `upsert_catalogue_product`, `create_direct_bill` (idempotent invoice, no stock checks or `change_stock`). See `docs/STOCK_FREE_BILLING_PIVOT.md`.
- Legacy inventory tables, restock/reconcile RPCs, and stock deduction on `finalize_invoice` may remain unused for compatibility; do not drop them without architect + operator approval.
- Publish database contracts before dependent work.
- Preserve RLS, store isolation, invoice snapshots, and operation-key idempotency.

## Constraints

- Never reset the production database, delete production data, or weaken RLS.
- Do not apply production migrations without a verified backup and isolated restore verification.
- Send proposed `PROJECT_MEMORY.md` updates to the architect via handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): never hardcode business data or expose runtime database reset endpoints.
