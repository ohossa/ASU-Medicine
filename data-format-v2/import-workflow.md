# ASU Portal Batch Import Workflow

Set `BATCH` to the exact approved JSON file inside its module’s `_ready` folder before running any selected import. Use an absolute path or a path relative to the repository root. Use `--only "$BATCH"` for both preview and any authorized write. Omitting `--only` selects the entire queue. Never move a draft or review record into that queue.

To recheck local work, run `npm run verify:questions` from the portal root. It runs intake fixtures, checks student feedback, regenerates the bank manifest, tests the app, typechecks and builds the site. It does not import or publish.

Use [local intake](../question-workflow/LOCAL_INTAKE.md) for raw material. Follow the [full review workflow](../QUESTION_IMPORT_WORKFLOW.md) for source reconciliation, medical acceptance, destination mapping and release. Historical one-off writers for old bank snapshots are retired. Never replay them to regenerate answers or add citation templates.

## Preflight

Keep the intended reviewed batches under `data-format-v2/question-intake/year-N/semester-N/CODE [Name]/_ready/`. Inspect every queued JSON file. The bulk command scans all modules when the selector is omitted. The direct command targets one staged file. Run from the project root.

    npx tsx data-format-v2/scripts/import-ready.ts --only "$BATCH" --dry-run --strict
    npx tsx data-format-v2/scripts/import-batch.ts --dry-run incoming.json staged-module.json

Both commands return a failure for unresolved records or invalid proposals. Neither dry run writes files. Validation is always required. Bulk preflights the selected queue in memory before changing banks. Remove `--dry-run` only for an authorized write after comparing staged results. Existing bank duplicates are preserved. Track incoming duplicate decisions in the job ledger.

Bulk writes backups, reports and the manifest. A failed preflight leaves all banks unchanged, marks valid peers SKIPPED and can move failed files with `--move-rejected`. Successful batches move to _imported. Direct import writes a sibling .import-report.json and needs a separate backup. Check disk errors and verify hashes after any interruption. Each changed bank uses a sibling .pending file, sync to disk, a check against the original bytes and a rename. Duplicate-only targets stay byte-identical. A previous .pending file blocks a second writer. After a crash, first confirm that no import is active, then preserve the pending file outside src/imports and compare it with the backup and target. Reconcile any incomplete write before retrying. The bank, archive and manifest operations do not form a cross-file transaction.

The optional external intake-agent requires explicit provider authorization and INTAKE_MODEL. It holds generated output in _drafts. It rejects inputs longer than 180,000 characters. Never send private drops automatically. Only a reviewed export can enter _ready.

## Accepted incoming batch format

The batch can contain mixed question types. It does not need canonical IDs.

```json
{
  "moduleCode": "MCNS-2",
  "defaultChapterTitle": "Brain Stem",
  "questions": [
    {
      "chapterTitle": "Brain Stem",
      "subject": "Anatomy",
      "lecture": 4,
      "type": "mcq",
      "text": "Which cranial nerve exits from the pontomedullary junction?",
      "options": ["III", "V", "VI", "XI"],
      "correctAnswer": "C",
      "explanation": "The abducens nerve exits at the pontomedullary junction."
    }
  ]
}
```

## What the importer does automatically

- A supplied chapter ID or exact normalized title limits the search. Conflicting or ambiguous chapters are held. Explicit lecture indices take precedence and must be within the selected subject’s range. A single lecture can be selected directly.
- Topic and content matches help resolve incomplete placement. Verify every destination against the approved organization ledger. Check past exams separately from practice.

- Finds the target module from the destination file.
- Creates a missing subject inside an existing chapter when needed.
- Converts `correctAnswer` letters to 0-indexed `correctIndex`.
- Generates canonical IDs using the next available sequence:
  - `MCNS2-CH3-ANAT-0501`
  - `MCNS2-CH3-MICR-0001`
- Preserves all six question types: `mcq`, `truefalse`, `matching`, `essay`, `case`, `fillblank`.
- Checks duplicates using normalized content. Reconcile each reported decision.
- Skips exact duplicates and reports them.
- Writes a JSON report with added, skipped, and review-needed items.

## Review-needed cases

The script does not guess dangerously. It marks a question for review when:

- No chapter can be matched.
- No subject can be inferred.
- MCQ/truefalse options are missing.
- `correctAnswer` is invalid for the option count.
- Essay `modelAnswer` is missing.
- Fillblank `blanks` are missing.

## Best practice for zero-hassle imports

For every new batch, ask the AI that generates it to include these fields per question:

- `chapterTitle` or `chapterId`
- `subject`
- `lecture`
- `type`
- `text`
- Type-specific answer fields
- `explanation`
- `keyConcept` when available

For every new parent and child, give the student one or two plain sentences explaining the decisive feature, mechanism or exception. Include a contrast only when it helps. Keep original wording, answer keys, citations, textbook and faculty names, page references and confidence notes in the private ledger. Omit headings, Markdown wrappers, answer echoes, generic filler and redundant key concepts. Hold the item if the evidence cannot support a reason.
