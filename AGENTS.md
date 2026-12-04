# superapp_v2 operating rules

## Before starting work

1. Read this file and PROJECT_MEMORY.md.
2. Check Git status and inspect relevant repository files.
3. Verify existing implementations, paths and configuration.
4. Reuse verified information before asking the user.
5. Identify dependencies and confirm exclusive file ownership.
6. Continue unfinished work and reuse completed modules.

## During work

- Record decisions and reasons, changed files, and new configuration.
- Reuse existing functionality, preserve other agents' work, and maintain backward compatibility where needed.
- Raise architecture changes with the architect before deviating from shared contracts.
- Use main as the sole permanent branch. Commit or push only when explicitly requested. Before a push, run `git pull --rebase origin <branch>`. Keep test suites, mock tests and test reports local. Deploy only with explicit authorization.
- **Single-environment, zero-code-change go-live:** Maintain one GitHub repository, one codebase, one active Vercel project (`martproductfortest`), one hosted Supabase database (`gtecmwdczbktpzmtyezr`), and one AI provider configuration. Never hardcode business data or add `TEST_MODE`/`DEMO_MODE` runtime branches. Transitioning from testing to live store operations uses an operator-only SQL cleanup (`docs/GO_LIVE_DATA_RESET.md`) with zero code changes.
- The canonical production application URL is `https://martproductfortest.vercel.app/`. Verify the deployed commit and domain on the Vercel project before production UAT; a GitHub Vercel status link alone does not prove which alias serves the application.
- `FieldMic` uses the existing voice recorder and the `DICTATE_FIELD` STT-only path (with lightweight Indian English script normalization only when needed). Keep customer text out of structured extraction and logs; keep voice-filled values editable and subject to the same validation as typed values.
- **Permanent Voice Language Policy:** Accept Indian English, Hindi, Hinglish, Mewari-influenced Hindi, and Indian accents automatically without requiring language selection before recording. Always output readable **Indian English in Roman/Latin script with standard Arabic digits (`0-9`) only** across all transcripts and voice-filled fields; never emit Urdu, Arabic, Devanagari, or other unsupported scripts. Preserve Indian customer names, surnames, brands, and SKUs. Store-specific Mewari spoken names go in product aliases (`language: local`). Do not claim Mewari recognition fixed without real native Mewari recordings in the speech-eval suite.
- **Permanent product objective — stock-free voice billing:** This app is a catalogue + voice billing PWA for a general store. Owners configure products, variants, aliases, prices and selling units. Workers speak items into a bill and tap **Bill** for a digital invoice. Do not build or reintroduce inventory quantity management, restock, reconcile, low-stock warnings, stock movements, or stock deduction on the active billing path. Binding contract: `docs/STOCK_FREE_BILLING_PIVOT.md`.
- **Noisy-store voice billing:** Browser speech is live hint only (`hi-IN` in quick mode). One utterance → mic auto-stop → **Groq Whisper STT** (`language=hi`, regional retail prompt) cleans Hindi/Hinglish → **local catalogue match** auto-adds **only when the top match is unique**; otherwise Heard + Proposed pick list. Never silent-add on price-identity or same-name ties alone. LLM extraction is last resort only. Never commit from interim or fragile browser finals. Synchronize catalogue via store Realtime.
- Keep authorization, payment verification and financial safeguards in place.
- Store raw credentials in root `.env.local` or an approved secret manager. Keep privileged keys server-side and secret values out of output, logs, Markdown and handoffs. Check authorized locations by presence only.

## Coordination and memory

- The architect owns shared contracts and assigns exclusive paths. Database contracts come first. Voice AI, backend and frontend can run in parallel once their contracts are agreed. Billing owns pricing rules, direct bill finalization UX integration and invoice snapshots (stock-free). QA validates completed modules throughout.
- Parallelize independent work and avoid unnecessary nested spawning. The architect resolves integration conflicts.
- After every task, report agent name, task performed, files created or modified, configuration changes, decisions, tests executed with actual results, remaining blockers and recommended next steps.
- The architect is the sole writer of PROJECT_MEMORY.md. Specialists send proposed updates through their handoffs. Consolidate memory at meaningful checkpoints, before session completion and before phase transitions.

## User interaction

- Check project memory, authorized environment settings and authenticated tools before asking for information. Do not search unrelated personal directories for credentials.
- Make reasonable reversible decisions and document assumptions. Ask when essential information is unavailable, permission is required, an operation is destructive or a meaningful paid commitment is involved.
- Follow approval and security restrictions. Start application development only after the Phase 1 master prompt.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
