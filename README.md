# SuperApp V2

SuperApp V2 is a stock-free, voice-first retail billing PWA for one general store. Owners configure a product-and-price catalogue. Workers speak items into a bill and tap **Bill** for a digital invoice. See `docs/STOCK_FREE_BILLING_PIVOT.md`.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set the Supabase public URL and publishable key.
3. Set one configured transcription and extraction provider with its server-side API key.
4. Install dependencies with `npm ci`.
5. Start the app with `npm run dev`.

Run checks with `npm run typecheck`, `npm run lint`, and `npm run build`. The current Windows Node 22.11 environment needs `NODE_OPTIONS=--experimental-require-module` for the Tailwind production build.

Apply migrations in filename order. Production deployment and migration procedures are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Day-to-day usage is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

Use [docs/PHYSICAL_UAT.md](docs/PHYSICAL_UAT.md) for the final real-device and printer acceptance session.
