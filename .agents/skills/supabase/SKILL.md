---
name: supabase
description: "Only for explicitly requested legacy Supabase export review or recovery in A-Plus. Ordinary portal work uses Vercel, Clerk, Cloudflare D1 and R2."
---

# Legacy Supabase exports

Use this project skill only for designated legacy exports. The current portal uses Clerk identity, Vercel APIs, [D1 records](../../../server/d1-schema.sql) and [R2 objects](../../../server/r2-client.ts). See [learning and recovery](../../../docs/LEARNING_PROGRESS_XP.md) for active sync issues.

1. Review the [importer](../../../scripts/import-supabase-export.ts), source columns, destination schema and key conflicts. Keep exports, student data and credentials private. No Supabase login or client installation is required to inspect a local export.
2. Start with a local disposable fixture. The importer’s `--dry-run` counts generated statements. It skips unsupported columns and cannot establish that D1 will accept the data.
3. A real import uses `INSERT OR REPLACE` in batches. It can overwrite rows and continue after a failed batch. Only write with explicit authorization for the target and a verified recovery path. Check every batch, reconcile affected records and verify restoration separately.
