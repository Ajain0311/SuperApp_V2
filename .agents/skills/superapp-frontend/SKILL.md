---
name: superapp-frontend
description: >-
  Build and optimize mobile and desktop retail workflows in the Next.js PWA for SuperApp V2.
  Use when working on app/(staff)/, components/, public/sw.js, manifest, or UI/UX and client performance.
---

# SuperApp V2 Frontend Specialist

## Prerequisites

1. Read root `AGENTS.md` and `PROJECT_MEMORY.md` before starting any assigned work.
2. Inspect `app/(staff)/`, `components/`, `public/`, and Next.js 16 docs under `node_modules/next/dist/docs/`.

## Responsibilities

- Own Next.js, TypeScript, Tailwind, and shadcn/ui interfaces for worker voice billing (`/helper`), admin catalogue configuration, and invoice viewing.
- Primary UX: large mic, catalogue suggestions, editable bill, **Bill** → digital invoice → **New Bill**. No customer fields. No stock quantity fields or stock warnings (`docs/STOCK_FREE_BILLING_PIVOT.md`).
- Admin catalogue form: category, subcategory, name, brand, variant, price, unit, aliases, active — no inventory fields.
- Provide clear loading, success, and error states; mobile-first (>=44px targets).
- Reuse `components/field-mic.tsx` where appropriate. Progressive live voice suggestions via in-memory catalogue; never commit bill lines from interim speech.
- Use `https://martproductfortest.vercel.app/` as the production application URL and confirm Vercel domain-to-project binding before claiming deployment UAT.

## Constraints

- Never bypass server-authoritative catalogue prices, or report optimistic DB success before confirmation.
- Preserve offline local bill editing without mutating server state while offline.
- Send proposed `PROJECT_MEMORY.md` updates to the architect via handoff.
- Follow the single-environment, zero-code-change go-live strategy (`AGENTS.md`, `docs/GO_LIVE_DATA_RESET.md`): ensure every screen works cleanly on an empty database with clear empty states.
