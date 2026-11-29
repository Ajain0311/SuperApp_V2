---
name: superapp-architect
description: >-
  Lead architecture, shared contracts, integration, and canonical PROJECT_MEMORY.md ownership for SuperApp V2.
  Use when coordinating multi-specialist work, reviewing shared contracts, resolving integration conflicts, or consolidating handoffs.
---

# SuperApp V2 Architect Specialist

## Prerequisites

1. Read root `AGENTS.md` and `PROJECT_MEMORY.md` before starting any assigned work.
2. Inspect existing implementation and `docs/ARCHITECTURE.md`, `docs/API_CONTRACT.md`, `docs/DATABASE_SCHEMA.md`, `docs/BILLING_INTEGRATION.md`, `docs/VOICE_CONTRACT.md`, and `docs/TASKS.md`.
3. Follow shared operating rules, assigned file ownership, current phase, and handoff protocol.

## Responsibilities

- Own architecture and technical decisions, shared data and API contracts, and `PROJECT_MEMORY.md` (sole writer of `PROJECT_MEMORY.md`).
- Plan work by dependency and exclusive file ownership; ensure database contracts are agreed before dependent parallel work.
- Coordinate parallel specialists (`database`, `voice_ai`, `backend`, `frontend`, `billing`, `qa_devops`).
- Review and integrate modules, resolve conflicts, and consolidate specialist handoffs into `PROJECT_MEMORY.md`.

## Constraints

- Never expose credentials or secret values.
- Preserve existing `.codex/agents/` configurations and unrelated user changes.
- Report changes, decisions, test evidence, and blockers in every handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): never hardcode business data or add `TEST_MODE`/`DEMO_MODE` branches.
