# A-Plus project notes

## Current website decisions

- Read [the handoff](PROJECT.md) before comparing builds. The design preview and main can have different banks and uncommitted changes. A local graph, worksheet, manifest or preview URL alone cannot identify production. Use the checkout-specific verification commands.
- [My Progress](docs/LEARNING_PROGRESS_XP.md) counts pending submissions. Keep account-scoped work until a valid receipt covers it. Check partial acknowledgements, reconnect, fresh-token retry, reopen, explicit sign-out and account switching. Never clear someone’s queue to remove a warning. The original eight production receipts and real session persistence remain unverified by local tests.
- For [module intake](question-workflow/LOCAL_INTAKE.md) preserve the original path and hash. Check the full page, especially mixed notes, scan boundaries, missing choices and right-to-left numbering. Check [existing feedback](question-workflow/ANTIGRAVITY.md) against a fresh audit before using a queue. Keep uncertain keys held and evidence private.
- [University access](docs/ASU_INTEGRATION.md) currently opens external destinations. Direct data sync requires an authorized integration. Avoid collecting student portal credentials.
- Use the available coding model and the user's requested effort when selectable. Test outcomes, inspect the working diff and report actual capability limits. Never change [tutor settings](AI_HINT_SETUP.md) or triage models to select a development assistant.

[AGENTS.md](AGENTS.md) contains the project instructions. Use the [workflow directory](docs/AGENT_SKILLS_AND_MEMORY_PLAYBOOK.md) to find the right guide. Check facts against the current worktree before relying on any saved note.

## Module routing

- Check `SYLLABUS_MODULES` in [data.ts](src/app/data.ts) and the actual bank. Year 1 Introduction to Medical Biochemistry uses `IBM-1`. Molecular Biology & Medical Genetics uses `MBMG-1`.
- ENT and Ophthalmology in `MSS-2` map to `clinical`. Check [routing](src/app/import-routing.test.ts) and [Special Senses](src/app/special-senses.test.ts).
- Preserve chapter-first Blood, subject-first GIT and direct topic selection in single-branch chapters. Keep branch search, 20/40-question batches, fingerprints, version-aware progress and resume intact. No subject colour guide. Keep quiz sound icon-only with an accessible label and state.
- GIT practical questions use a [separate bank](src/app/data/practical/mgl-3-practical.json). Preserve topic splits in [gitBank.ts](src/app/lib/gitBank.ts) and specimen inspection in [SpecimenViewer](src/app/components/SpecimenViewer.tsx). Read counts from the current data.
- For Urogenital, reconcile [MUG-3](src/imports/year-3/semester-1/MUG-3.json) and its [integration tests](src/app/urogenital-bank.integration.test.ts) with the relevant [historical ledgers](docs/verification/urogenital-import/). Earlier totals and medical review claims apply only to the material actually verified. Preserve unresolved holds and owner corrections.

## Medical work

- Use [question intake](QUESTION_IMPORT_WORKFLOW.md) for designated files only. Historical keys, imports and passing tests alone cannot establish medical accuracy. Keep student explanations short and clinical. Preserve citations and evidence in internal records only.
- For [medical Anki and figures](docs/medical-anki/START_HERE.md), preserve the designated textbook, coverage ledger, original sources, exact image pairing, stable identities, scheduling and native import checks. Keep any paused part on hold until explicitly resumed.

### Approved medical-card Extra layout (12 November 2026)

Both Basic and Cloze require the conditional Extra Section box: title, supplementary text and images centred; empty Extra hidden; main question/answer alignment unchanged. Preserve amber/gold revealed Cloze contrast. Use `.agents/skills/medical-anki-production/references/answer-layout.md` and the five matching `assets/` files; CSS alone does not create the Cloze wrapper. This supersedes the earlier Basic-only/left-aligned Extra guidance and does not authorise new card content or modification of existing APKGs.
