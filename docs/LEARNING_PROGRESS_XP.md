# My Progress, learning sync, and XP

My Progress opens `/learning`. The pending banner counts submissions saved on the current device. A submission can include several answers. The header sync action shows pending learning submissions and retries both account sync paths.

| Path | Data and authority |
| --- | --- |
| `/api/learning` on Vercel | Clerk authenticates the account. Cloudflare D1 stores graded answers, XP, activity and leaderboard data. Redis is the legacy mode when D1 is unconfigured. |
| `/api/sync` on Vercel | Account preferences, local quiz history, bookmarks and drafts. The current progress blob goes to R2, with compatibility for legacy data. |
| My Progress dashboard | Reads confirmed data through the learning API. It can show an account-scoped cached snapshot during a failure. The history cursor lets it fetch changed or deleted entries since the last read. |

## What happens after an answer

1. The app saves a submission to the account-scoped browser queue before sending it. The XP bubble is provisional. The progress total comes from the server.
2. The learning API verifies the Clerk token and academic year, loads the selected canonical module, and grades against the current published answer. New submissions carry the version the student saw. When that assessment changes before sync, the original response stays pending because option positions or grading may have changed. The bank editor, student bank and learning service share the published overlay rules for version checks, moves, creates and deletes. A stale overlay from a previous release cannot insert a second copy into the grading bank.
3. The server records the learning entries and applicable XP transactionally. The ledger prevents a duplicate reward after a repeat attempt or a lost response. The client removes confirmed items from the queue and retains any references returned in `unprocessedQuestionIds`. A malformed success response leaves the batch queued.
4. The client retries once with a freshly minted Clerk token on HTTP 401. It retries saved submissions after reconnecting, returning to the tab, or choosing **Sync now**. An unavailable service, invalid batch or year conflict leaves outstanding items on the device.

A retired question can remain pending because its original answer can no longer be graded from the published bank. A live correction and an offline submission can arrive in either order. Investigate the source ID, module and answer-key history before applying a recovery. Preserve answer meaning when considering a mapping, especially for answer-option indices and case parts.

## Incident recovery

- Open My Progress in the browser profile that showed the issue. Let the initial retry settle before recording the pending count and visible error. Keep the browser data and account intact. **Discard pending** removes unconfirmed learning submissions.
- Reproduce with a dedicated test account and an eight-submission fixture. Test partial rejection, lost responses, a revoked or expired token, reconnect, and a second tab. Check the original account only within its authorized scope. Record per-answer outcomes without copying private answers, tokens, or identifiers into release notes.
- For a failure limited to one module, load the production bank with current published edits. Check version guards, reused IDs and moved or retired questions. For widespread failures, check D1 quota, binding and schema health, R2 and Redis as applicable, and Clerk session configuration.
- Retry the original queue after deployment. Pending zero confirms the queue drained. Confirm the relevant answer receipts or stored entries before reporting that all of the original answers were recovered.

## Session restoration

Clerk controls the real browser session, its expiration and revocation. The local snapshot renders an account-scoped shell during startup and supports offline review. Vercel APIs require a valid Clerk token. When Clerk explicitly reports signed out, the app clears that snapshot and shows sign-in. To investigate recurring prompts, verify the production publishable-key instance, frontend domain and dashboard session options. Test a browser reopen and actual sign-out in the affected browser profile.

## Release checks

Run `npm test`, `npm run typecheck`, and `npm run build`. The targeted suites are `learning-bank`, `learning-service`, `learning-queue`, `learningQuestionVersions`, `App.optimisticAuth`, and the `sync-api`, `sync-r2` and `sync-year-preservation` suites. Confirm the intended commit on Vercel and GitHub Pages. For a bank release, check the generated manifest and served assets independently of the learning API.

Use [Cloudflare deployment and storage](CLOUDFLARE_MIGRATION.md), the [website release workflow](../WEBSITE_UI_WORKFLOW.md), and the [question import and release workflow](../QUESTION_IMPORT_WORKFLOW.md) for changes that cross those boundaries.
