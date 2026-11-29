# Backup and recovery

## Before production changes

Confirm the selected Supabase plan’s backup and point-in-time recovery coverage. Record the evidence and schedule in the release record. If the plan does not provide the required recovery point objective, create an encrypted logical backup with authorized operator access and restore it to an isolated environment before relying on it.

The Phase 5 read-only CLI audit found the authorized project has no listed physical backup and PITR is disabled. No migration should be applied until an operator creates and verifies a recoverable backup strategy.

## Recovery procedure

1. Stop inventory and billing activity.
2. Preserve the incident timestamp, deployed application version and error evidence.
3. Restore to an isolated Supabase project first.
4. Verify product catalogue, inventory ledger, invoices and order lifecycle before directing traffic to restored data.
5. Deploy an application build compatible with the restored database schema.
6. Reconcile any sales captured outside the system through authorized stock adjustments with audit records.

## Exports

An authorized administrator or operator should retain periodic exports of product catalogue, inventory ledger and invoice history. Verify export restoration in an isolated environment. Never test restore procedures against live shop inventory.

## Operational recovery

Network interruption keeps helper drafts in browser storage until the user sends them. A pending financial request retains its idempotency key for retry. If the AI quota is exhausted or the provider is unavailable, staff use manual product lookup and entry.

