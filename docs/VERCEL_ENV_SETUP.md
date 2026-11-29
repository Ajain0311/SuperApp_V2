# Vercel Environment & Project Consolidation Guide (SuperApp V2)

## 1. Recommended Single Vercel Project

- **Active Permanent Project:** `martproductfortest` (`https://martproductfortest.vercel.app/`) — confirmed live (`HTTP 200`, CSP wired to `gtecmwdczbktpzmtyezr.supabase.co`).
- **Unused Project:** `martappv2` (`https://martappv2.vercel.app/`) — confirmed `404 DEPLOYMENT_NOT_FOUND`. Do not delete or disconnect without explicit owner approval.

## 2. Minimum Required Environment Variables

Configure these in **Vercel Dashboard -> `martproductfortest` -> Settings -> Environment Variables**:

### Supabase (Already Configured)
- `NEXT_PUBLIC_SUPABASE_URL` — `https://gtecmwdczbktpzmtyezr.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable anon key

### Voice AI (Required to Enable Voice Assistant)
- `STT_PROVIDER=groq`
- `EXTRACTION_PROVIDER=groq`
- `GROQ_API_KEY=<your-groq-api-key>`
- `GROQ_STT_MODEL=whisper-large-v3-turbo`
- `GROQ_EXTRACTION_MODEL=openai/gpt-oss-20b`

> **Security:** Keep `GROQ_API_KEY` server-only (never prefix with `NEXT_PUBLIC_`).

## 3. Vercel Hobby Build & Region Notes

- **Why `vercel.json` `regions` was removed:** Vercel Hobby rejects `regions` arrays in `vercel.json` during deployment validation. Set **Function Region** to **Tokyo (`hnd1`)** in **Vercel Dashboard -> Project Settings -> Functions** (to co-locate with Supabase `ap-northeast-1`).
- **Node version:** `scripts/build.mjs` now checks `process.allowedNodeEnvironmentFlags.has("--experimental-require-module")` so builds succeed on both Node 20.x and Node 22.x+.

## 4. Staff Sign-In Format

- `/login` accepts a plain username (mapped to `{username}@superapp.local` in `app/login/actions.ts`, e.g., `owner`, `billing`, `helper1`, `helper2`, `helper3`) or a full email address for Supabase Auth `signInWithPassword`.
