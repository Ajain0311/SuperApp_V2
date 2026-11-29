# Vercel Environment Setup Guide (SuperApp V2)

## 1. Required Environment Variables

Configure these in **Vercel Dashboard -> Project -> Settings -> Environment Variables** (for **Production** and **Preview**):

### Supabase (Already Configured)
- `NEXT_PUBLIC_SUPABASE_URL` — `https://gtecmwdczbktpzmtyezr.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable anon key

### Voice AI (Required to Enable Voice Assistant)
Recommended provider (**Groq** — verified free-tier support for `whisper-large-v3-turbo` and `openai/gpt-oss-20b` strict JSON schema):

- `STT_PROVIDER=groq`
- `EXTRACTION_PROVIDER=groq`
- `GROQ_API_KEY=<your-groq-api-key>`
- `GROQ_STT_MODEL=whisper-large-v3-turbo`
- `GROQ_EXTRACTION_MODEL=openai/gpt-oss-20b`

> **Security:** Keep `GROQ_API_KEY` server-only (do NOT prefix with `NEXT_PUBLIC_`). Never commit keys to Git.

## 2. Deployment Region

`vercel.json` pins serverless functions to `hnd1` (Tokyo) to match the Supabase project region (`ap-northeast-1`), eliminating cross-Pacific latency between US East (`iad1`) and Tokyo.

## 3. Post-Setup Verification

1. Trigger a Vercel redeploy after saving the environment variables.
2. Sign in as a `HELPER` or `ADMIN` on `https://martproductfortest.vercel.app/`.
3. Record a short voice command (e.g., *"Aashirvaad atta 5 kilo ke 2 packet"*).
4. Verify `POST /api/voice/preview` returns `200 OK` with `transcript`, `extraction`, and `matches`.
