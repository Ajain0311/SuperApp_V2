# Architecture

One Next.js App Router application serves all staff. Supabase Auth establishes identity. The server resolves an active profile by verified user ID. PostgreSQL derives store and role again from that identity for reads and mutations. Browsers use the public Supabase key and staff session. Privileged credentials stay on the server.

| Interface | Route | Workflow |
| --- | --- | --- |
| Helper | `/helper` | Prepare separate customer orders, confirm recognized items, submit to the counter and track status |
| Biller | `/billing` | Review the store queue, edit submitted orders, finalize once and print invoices |
| Admin | `/admin` | Maintain the catalogue, manage stock and prices, administer staff, and review sales and stock movements |

Phase 2 connects voice preview and the admin inventory workflows. The helper can review a voice order preview. Order submission, the live billing queue and invoice printing are Phase 3 integration tasks. Staff use password sign-in and receive roles through trusted provisioning. There is no public registration or self-assignment.

PostgreSQL is authoritative for SKUs, stock, prices and invoices. The backend validates incoming requests with Zod and calls restricted RPCs using the staff session. The transaction records stock and invoice changes together. Realtime order changes trigger a queue refetch under the same read policy. The PWA manifest supports installation, and offline mode cannot post a sale or cache staff data.

## Local setup

1. Run `npm ci` and `npm run dev`.
2. Apply the migrations in `supabase/migrations/` in timestamp order to an authorized Supabase project.
3. Disable public sign-up, then create staff users through Supabase Auth administration. Through a trusted database connection, insert the shop in `public.stores` and a `public.profiles` row for each user with their Auth UUID as `id`, the shop UUID as `store_id`, a `display_name`, and the appropriate staff `role`.
4. Copy `.env.example` to `.env.local` and configure the Supabase URL and public client key. The staff flow uses the caller's session. Follow the [voice contract](VOICE_CONTRACT.md) to verify xAI access and quota before configuring extraction.
5. For deployment, configure environment variables in an authorized Vercel project. Serve over HTTPS for installation and microphone access.
