# Implementation ownership

| Role | Owned surface | Dependencies |
| --- | --- | --- |
| Architect | Shared architecture, contracts and project memory | Reviews database and implementation contracts |
| Database | Core migration and database documentation | Defines tenant, profile, SKU and ledger contracts first |
| Billing | Billing migration and order/invoice lifecycle | Uses core stock and idempotency functions |
| Backend | Supabase session, role checks, operation route and request validation | Uses profile and RPC contracts |
| Frontend | App shell, staff routes, components and PWA assets | Uses staff guard and role routes |
| Voice AI | Extraction and product matching contract | Uses normalization and authorization contracts |
| QA/DevOps | Local verification and deployment readiness | Validates app, migrations and transaction invariants |

Phase 2 integrates recording, transcription, extraction and confirmation, then wires helper, billing and admin workflows to the validated operations. Hosted authentication, realtime and deployment checks require authorized service configuration.
