# A-Plus project skills

Follow the [project instructions](../AGENTS.md) and [workflow directory](../docs/AGENT_SKILLS_AND_MEMORY_PLAYBOOK.md). Use the [Apple design skill](skills/apple-design/SKILL.md) for website UI work. Local skills are readable as Markdown. No graph rebuild, plugin installation or external memory is required.

## Question import and routing

Read [question intake](../QUESTION_IMPORT_WORKFLOW.md) first. When bank structure, schema, subject lists or importer behavior change, update the affected [schema](../data-format-v2/schema.md), [usage guide](../data-format-v2/HOW_TO_USE.md), [import workflow](../data-format-v2/import-workflow.md) and [quick start](../ADDING_QUESTIONS.md).

Check `lectureNames` for exact then substring matches before keyword fallback. Verify the resulting placement against the bank. ENT and Ophthalmology in `MSS-2` map to `clinical`. Keep source evidence and textbook citations internal. Give students a short clinical rationale.

For bank or importer changes, include these checks alongside the intake workflow’s review, runtime and release gates.

```sh
npx vitest run src/app/import-routing.test.ts src/app/special-senses.test.ts
npx tsx data-format-v2/scripts/validate-banks.ts
```

Keep work local unless the user authorizes publication. Preserve unrelated work and stage only reviewed files.

## Medical Anki and visual asset workflows

Read the project-local `docs/medical-anki/START_HERE.md`, `MEDICAL_ANKI_WORKFLOW.md` and `IMAGE_EXTRACTION_WORKFLOW.md`, then apply both sibling skills in `.agents/skills/medical-anki-production/` and `.agents/skills/medical-image-extraction/`. Paths here are relative to the repository root.

Preserve textbook authority, complete source accounting, standalone concise recall, exact card–image relevance, immutable published identities and actual Anki update tests. Composite PDF rendering normally uses 300 DPI; complete readable native rasters are allowed, especially when slide placement distorts them. No artificial upscaling, fixed minimum-pixel rejection, blanket catalogue approval or destructive parity cleanup. Preserve authentic labels/captions/keys, inspect all visible text and use separate hash-bound asset/pair review. Mechanical tests do not establish medical accuracy, actual viewing, permissions or physical mobile behaviour. Use the current workflow's applicable gates rather than historical Urogenital-specific test counts.

### Approved medical-card Extra layout (12 November 2026)

Both Basic and Cloze require the conditional Extra Section box: title, supplementary text and images centred; empty Extra hidden; main question/answer alignment unchanged. Preserve amber/gold revealed Cloze contrast. Use `.agents/skills/medical-anki-production/references/answer-layout.md` and the five matching `assets/` files; CSS alone does not create the Cloze wrapper. This supersedes the earlier Basic-only/left-aligned Extra guidance and does not authorise new card content or modification of existing APKGs.
