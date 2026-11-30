# Implementation ownership

| Role | Owned surface | Dependencies |
| --- | --- | --- |
| Architect | Shared architecture, contracts, `docs/STOCK_FREE_BILLING_PIVOT.md`, `PROJECT_MEMORY.md` | Reviews database and implementation contracts |
| Database | Migrations, catalogue/bill RPCs, `docs/DATABASE_SCHEMA.md` | Additive stock-free billing schema first |
| Billing | Direct bill client, pricing helpers, invoice UI | Uses `CREATE_DIRECT_BILL` and catalogue prices |
| Backend | Operations Zod + route, catalogue/bill API wiring | Uses profile and RPC contracts |
| Frontend | `/helper` voice bill UI, admin catalogue form | Uses staff guard and operations API |
| Voice AI | Extraction, quantity/identity parse, catalogue match | Uses voice + catalogue contracts |
| QA/DevOps | Local verification and deployment readiness | Validates app, migrations and bill invariants |

**Pivot ownership detail:** see exclusive paths in `docs/STOCK_FREE_BILLING_PIVOT.md`. Permanent objective is stock-free voice billing. Hosted migration apply requires backup + approval.
