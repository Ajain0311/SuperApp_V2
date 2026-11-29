# Deployment

## Required configuration

Configure these Vercel environment variables for Production and Preview where appropriate.

| Variable | Required | Use |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Browser RLS-authenticated connection |
| `STT_PROVIDER` | Yes for voice | `groq`, `xai`, or `openai` |
| `EXTRACTION_PROVIDER` | Yes for voice | `groq`, `xai`, or `openai` |
| Provider API key | Yes for selected provider | Server-side transcription and extraction |
| Provider model variables | Recommended | Pin the selected models |
| `DATABASE_URL` | Operator only | Migration and backup access |

The browser must never receive provider keys, `DATABASE_URL`, or a service-role key.

## Database release

1. Confirm the Supabase target project and the active production URL.
2. Create and verify a restorable backup before any migration.
3. Inspect remote migration history with `supabase migration list --remote`.
4. Review the remote migration plan with `supabase db push --dry-run --remote`.
5. Apply the numbered migrations in order. Migration `20261128000400` adds enum values and must commit before `20261128000500`.
6. Verify the store schema, RLS, Realtime publication, and migrations `00400` through `00800` with isolated smoke data.

The Phase 6 read-only probe found that the authorized project does not yet expose the Phase 3 lifecycle columns or the Phase 4 settings and dashboard objects. Apply migrations only after completing the backup gate.

Never reset a live shop database. Deploy an application build that understands the migrated order lifecycle before sending traffic to it.

## Staff provisioning

Create one owner, one biller and three helper accounts through Supabase Auth using individual email addresses or invitations. Create their same-store profile records with the intended role through the authorized operator workflow. Verify each account signs in separately and cannot view another store. Keep passwords and invitation links out of source control, tickets and documentation.

## Vercel release

1. Link the existing authorized Vercel project.
2. Set the required environment variables in Vercel.
3. Deploy the committed `main` branch.
4. Confirm the HTTPS URL, login redirect URLs in Supabase Auth, service worker registration, and manifest.
5. Run the production smoke checklist before announcing the release.

## Production smoke data

Use an isolated test store or clearly identifiable test products. Do not use shop inventory for smoke tests. Confirm the test data is removed or reconciled through audited workflows after the release window.

## Rollback

Roll back the Vercel application to the prior compatible build. Database migrations require a separately verified recovery plan. Do not reverse data migrations on a live database as a quick rollback.
