# SuperApp V2

SuperApp V2 is a voice-first retail inventory and billing PWA for one store. Helpers build customer orders, billers finalize invoices, and administrators manage products, staff access and store settings.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set the Supabase public URL and publishable key.
3. Set one configured transcription and extraction provider with its server-side API key.
4. Install dependencies with `npm ci`.
5. Start the app with `npm run dev`.

Run checks with `npm run typecheck`, `npm run lint`, and `npm run build`. The current Windows Node 22.11 environment needs `NODE_OPTIONS=--experimental-require-module` for the Tailwind production build.

Apply migrations in filename order. Production deployment and migration procedures are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Day-to-day usage is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

Use [docs/PHYSICAL_UAT.md](docs/PHYSICAL_UAT.md) for the final real-device and printer acceptance session.
