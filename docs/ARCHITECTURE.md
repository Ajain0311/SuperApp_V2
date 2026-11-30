# Architecture

One Next.js App Router application serves all staff. Supabase Auth establishes identity. The server resolves an active profile by verified user ID. PostgreSQL derives store and role again from that identity for reads and mutations. Browsers use the public Supabase key and staff session. Privileged credentials stay on the server.

**Permanent product objective:** stock-free voice-first retail billing against a configured product-and-price catalogue. See `docs/STOCK_FREE_BILLING_PIVOT.md`. Legacy inventory tables and queue finalization RPCs may remain in the schema for compatibility; the primary UX does not manage physical stock.

| Interface | Route | Workflow |
| --- | --- | --- |
| Worker (Helper) | `/helper` | Voice/manual catalogue billing on the phone: build a bill, tap **Bill**, view digital invoice, start **New Bill**. No customer fields. No stock gates. |
| Biller | `/billing` | Invoice history and optional legacy queue tools. Primary workers bill directly from `/helper`. |
| Admin | `/admin` | Configure catalogue (category, subcategory, name, brand, variant, price, unit, aliases, active). Staff and store settings. No stock quantity management in the active UI. |

Staff use password/username sign-in and receive roles through trusted provisioning. There is no public registration or self-assignment.

PostgreSQL is authoritative for product identity, catalogue prices and invoices. The backend validates requests with Zod and calls restricted RPCs using the staff session. **`CREATE_DIRECT_BILL`** creates an immutable invoice from catalogue prices without stock checks or stock movements. Idempotent operation keys prevent duplicate bills. The PWA manifest supports installation; offline mode cannot post a sale or cache staff data.

## Local setup

1. Run `npm ci` and `npm run dev`.
2. Apply the migrations in `supabase/migrations/` in timestamp order to an authorized Supabase project.
3. Disable public sign-up, then create staff users through Supabase Auth administration. Through a trusted database connection, insert the shop in `public.stores` and a `public.profiles` row for each user with their Auth UUID as `id`, the shop UUID as `store_id`, a `display_name`, and the appropriate staff `role`.
4. Copy `.env.example` to `.env.local` and configure the Supabase URL and public client key. The staff flow uses the caller's session. Follow the [voice contract](VOICE_CONTRACT.md) to verify xAI access and quota before configuring extraction.
5. For deployment, configure environment variables in an authorized Vercel project. Serve over HTTPS for installation and microphone access.
