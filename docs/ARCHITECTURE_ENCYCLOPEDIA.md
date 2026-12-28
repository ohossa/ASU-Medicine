# A-Plus architecture and verification map

Use [AGENTS.md](../AGENTS.md) for project rules. Read the current source and tests before changing a contract. The examples below identify where to check behavior. They make no claim about the current deployment or the medical review status of any bank.

## Application and navigation

1. [PortalEntry](../src/PortalEntry.tsx) loads public support and legal pages separately from [StudyEntry](../src/StudyEntry.tsx). StudyEntry mounts Clerk and [App](../src/app/App.tsx), which coordinates study routes, quiz state and results. Check [startup and semester selection](STARTUP_AND_SEMESTER_DEFAULTS.md) for account preferences.
2. [YearModules](../src/pages/YearModules.tsx) reads `SYLLABUS_MODULES` in [data.ts](../src/app/data.ts). [StudyMode](../src/pages/StudyMode.tsx) filters available formats by content. A catalog entry alone does not mean practice questions exist. Check the [generated manifest](../src/app/generated/bankManifest.json), the module and its runtime counts.
3. [RouteDataGate](../src/app/loading/RouteDataGate.tsx) loads module data for study routes and supports retry. GIT practical uses a [separate lazy bank](../src/app/data/practical/mgl-3-practical.json). Keep [GIT collections and lecture topics](../src/app/lib/gitBank.ts) separate from each other and preserve [specimen viewing](../src/app/components/SpecimenViewer.tsx).
4. [Practice navigation](../src/app/learning/practiceNavigation.ts) determines subject branches, current attempts and stable 20/40-question batches. Blood starts with chapters, GIT with subjects. Single-branch chapters open directly to topics. Keep topic search and custom practice within the selected branch. The broader [question search](../src/app/search/engine.ts) has its own scope, filters and child anchors.
5. [QuizInterface](../src/app/components/QuizInterface.tsx) uses the [quiz engine](../src/app/hooks/useQuizEngine.ts) and [session state](../src/app/hooks/useQuizSession.ts). Keep IDs, answer order, grading and saved-session compatibility intact through [results](../src/app/components/ResultsDashboard.tsx) and missed-question review. Preserve valid false and zero-index answers.

Use the [UI workflow](../WEBSITE_UI_WORKFLOW.md) for responsive, keyboard, language, appearance and release checks. Follow [brand guidance](BRANDING.md) and shared React styles. [Anki downloads](../src/pages/AnkiDecksPage.tsx) use the [deck catalog](../src/app/data/ankiDecks.ts). Link resolution alone cannot verify a download or an Anki import.

## Bank intake and edits

- Follow the [intake workflow](../QUESTION_IMPORT_WORKFLOW.md) for user-designated sources and the [schema](../data-format-v2/schema.md) for field contracts. Inspect [conversion](../data-format-v2/scripts/import-ready.ts), [validation](../data-format-v2/scripts/validate-banks.ts), runtime loading and [grading](../src/app/utils/quiz.ts). Verify the parent and each applicable child. Preserve source anchors, held items, historical keys, owner corrections and duplicate relationships.
- Give students a short clinical explanation of the decisive clue or mechanism. Keep citations, textbook references, evidence and review notes in internal ledgers. A validator or successful build cannot establish medical correctness.
- [Question edits](../server/question-edit-service.ts) preserve question and child IDs. Moves retain the original edit identity. [Revision checks](../server/question-edit-store.ts) guard writes. Reload current state on conflict and confirm persistence before claiming success.
- [Published overlays](../src/app/lib/publishedEdits.ts) and the [server learning bank](../server/learning-bank.ts) must agree on the active question and placement. Test moves, removals, restores and stale baselines. Resolve server-compatible versions via [learningQuestionVersions](../src/app/loading/learningQuestionVersions.ts). Runtime assessment versions and canonical server hashes can differ.

## Identity, storage and recovery

Vercel serves the app and [API handlers](../api/). Clerk provides identity. Verify account and owner authorization server-side. A cached browser session or hidden control provides no authorization. Keep service credentials on the server. The GitHub Pages mirror has a separate static build.

| Area | Implementation | Contract to protect |
| --- | --- | --- |
| Learning and XP | [Learning API](../api/learning.ts), [service](../server/learning-service.ts), [D1 schema](../server/d1-schema.sql) | Server grading, version checks, duplicate reward prevention and per-answer acknowledgement |
| Preferences, drafts and history | [Sync API](../api/sync.ts), [R2 client](../server/r2-client.ts), [browser sync](../src/app/hooks/useCloudSync.ts) | Account isolation, merge behavior, retries and persistence after reload |
| Backups | [Backup service](../server/cloudflare-backup-service.ts) | Preserve the last good backup if a read or upload fails. Write the latest copy only after the dated snapshot is durable. |
| Reports and analytics | [Reports](../api/question-reports.ts), [analytics](../api/admin-analytics.ts), [presence](../server/presence-service.ts) | Restrict private data to authorized roles. Check configured D1 and any fallback paths before diagnosing failures. |
| AI services | [Student tutor](../api/hint.ts), [report triage](../server/triage-provider.ts) | Separate server configuration and access controls. The coding model selects neither service. |

Follow [learning and recovery](LEARNING_PROGRESS_XP.md) for lost responses, partial acknowledgements and account switching. Keep unconfirmed submissions queued. Test with disposable data and preserve existing learning history. [Supabase export ingestion](../scripts/import-supabase-export.ts) is a legacy migration utility. Ordinary portal changes use D1 and R2.

## Build and updates

[package.json](../package.json) defines the supported Node version and scripts. Development and build hooks regenerate the bank manifest, version and sitemap. Inspect the diff so unrelated generated output stays out of a release.

Check [version handling](../src/app/hooks/useVersionCheck.ts) and [update notices](../src/app/components/SiteUpdateNotice.tsx) for reloads during active practice. Keep drafts and timers safe. For an authorized release, verify the exact Vercel deployment, affected assets and API behavior separately from CI and Pages. See the [release workflow](../WEBSITE_UI_WORKFLOW.md).
