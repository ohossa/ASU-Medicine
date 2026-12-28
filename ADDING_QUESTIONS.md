# Adding questions to ASU Medical Portal

Set `BATCH` to the exact approved JSON file inside its module’s `_ready` folder before running any selected import. Use an absolute path or a path relative to the repository root. Use `--only "$BATCH"` for both preview and any authorized write. Omitting `--only` selects the entire queue. Never move a draft or review record into that queue.

To recheck local work, run `npm run verify:questions` from the portal root. It runs intake fixtures, checks student feedback, regenerates the bank manifest, tests the app, typechecks and builds the site. It does not import or publish.

For mixed folders or downloaded ZIPs, start with [local intake](question-workflow/LOCAL_INTAKE.md). Choose **Question Intake → Modules → year → semester → module → 00 Drop Here**. Use the top-level **Drop Here** for unfiled downloads. Open the resulting job’s **START HERE.html**. Resume from its manifest and review queue before converting to website JSON.

For every new parent and child, give the student one or two plain sentences explaining the decisive feature, mechanism or exception. Include a contrast only when it helps. Keep original wording, answer keys, citations, textbook and faculty names, page references and confidence notes in the private ledger. Omit headings, Markdown wrappers, answer echoes, generic filler and redundant key concepts. Hold the item if the evidence cannot support a reason.

Use **[CONVERSION_PROMPTS_MASTER.md](./CONVERSION_PROMPTS_MASTER.md)**, Portable v3. It is a single self-contained prompt for any capable AI chat, including one without this repository or our conversation.

For your exact upload-to-live sequence and ready-to-copy requests, use **[START_TO_FINISH.md](./question-workflow/START_TO_FINISH.md)**.

1. Supply the prompt and question PDFs, in upload waves if needed. The AI reads every page visually, extracts full source text/questions/answers, records duplicates/uncertainty, and saves a resumable package. **The book is not required yet.**
2. Supply the book/layout later with **[CHAPTER_ORGANIZATION_PROMPT.md](./question-workflow/CHAPTER_ORGANIZATION_PROMPT.md)** and the full saved job. Build the exact book map, complete the master’s source-based medical review, then classify accepted versions and assemble without changing their content.
3. Provide current website destination data or return the full package to this repository-capable agent. Map questions to actual module/chapter/subject/lecture destinations and export flat per-module incoming JSON.
4. Stage/validate the intended import, apply it when authorized, verify the bank/tests/build/UI, then publish when explicitly requested and check the live website.

## Formats and paths

- Incoming batch: `{ "moduleCode": "CODE", "questions": [...] }`. Its flat questions have no manually generated canonical IDs.
- Canonical bank: `src/imports/year-N/semester-N/CODE.json`, with `schemaVersion: 1`, metadata and chapter/subject nesting.
- Intake: `data-format-v2/question-intake/year-N/semester-N/CODE [Name]/` with `_raw`, `_ready`, `_imported`, `_reports`, `_rejected`.
- Only intended incoming JSON goes in `_ready`. Keep ledgers, review records, report JSON and other artifacts elsewhere.
- Exact formats for all six question types, subject names, key indices and evidence requirements are embedded in the main prompt's Section 12.
- An offline chat can use [website-destination-context.json](./question-workflow/website-destination-context.json) as a dated map; verify it against current banks before import. It contains no teaching authority and does not prove deployed contents.

## Repository checks

Run from the repository after inspecting current code, runner availability and the intended queued files:

```sh
npx tsx data-format-v2/scripts/import-ready.ts --only "$BATCH" --dry-run --strict
npx tsx data-format-v2/scripts/validate-banks.ts
npx vitest run src/app/git-assessment2-intake.test.ts src/app/git-ca2-intake.test.ts src/app/git-bank.integration.test.ts src/app/urogenital-bank.integration.test.ts
npm test
npm run build
```

After a satisfactory staged result, backup and authorization to import, the bulk mutation command is `npx tsx data-format-v2/scripts/import-ready.ts --only "$BATCH" --strict`. Omitting the selector scans every `_ready` folder. Do not run it blindly on historical files. The single-batch importer writes directly and needs equivalent staging/backup precautions.

Verify actual routes, preserved fields, duplicate handling and every `needsReview` entry. “Strict” and a zero exit code do not establish that every incoming item was accepted. Do not change existing question IDs, delete unrelated content, or reorder existing lecture indices as an incidental import effect.

Successful local import/build is not deployment. The final stage confirms that the intended release is live and affected question routes, types, answers, explanations and visuals work. If access or checks are blocked, report the exact pending stage.

See [question-workflow/README.md](./question-workflow/README.md) for preserved original Pulse prompts and instruction backups.

For complete repository intake safeguards, use [QUESTION_IMPORT_WORKFLOW.md](./QUESTION_IMPORT_WORKFLOW.md). For chapter/subject/topic navigation, Apple design, topic sessions and production checks, use [WEBSITE_UI_WORKFLOW.md](./WEBSITE_UI_WORKFLOW.md). Organization changes preserve accepted question payloads and learning identities; image-dependent questions remain excluded under the current policy.
