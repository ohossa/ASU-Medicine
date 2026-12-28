# A-Plus project instructions

Start with [AGENTS.md](AGENTS.md). Its local-work, medical, publishing and UI rules apply across coding tools. The [workflow directory](docs/AGENT_SKILLS_AND_MEMORY_PLAYBOOK.md) links the project skills and verification guides. Read the relevant source and tests directly. Optional graph and memory tools require no setup or refresh for routine tasks.

Use the coding model available in the session. Leave the student tutor and report triage configuration alone unless the user requests a change.

## Medical Anki and image workflows

For medical flashcard creation or illustrated APKG updates, start at [docs/medical-anki/START_HERE.md](docs/medical-anki/START_HERE.md). Read [MEDICAL_ANKI_WORKFLOW.md](MEDICAL_ANKI_WORKFLOW.md) and [IMAGE_EXTRACTION_WORKFLOW.md](IMAGE_EXTRACTION_WORKFLOW.md), then use both repository-local skills in `.agents/skills/medical-anki-production/` and `.agents/skills/medical-image-extraction/`. These are real portable project files; a skill loader is optional. Preserve the source/coverage, visual/pairing, stable-identity and native update gates; historical blanket 300-DPI/minimum-pixel/catalogue-perfection rules are superseded. A current source file takes precedence over an older graph summary of it.


### Approved medical-card Extra layout (12 November 2026)

Both Basic and Cloze require the conditional Extra Section box: title, supplementary text and images centred; empty Extra hidden; main question/answer alignment unchanged. Preserve amber/gold revealed Cloze contrast. Use `.agents/skills/medical-anki-production/references/answer-layout.md` and the five matching `assets/` files; CSS alone does not create the Cloze wrapper. This supersedes the earlier Basic-only/left-aligned Extra guidance and does not authorise new card content or modification of existing APKGs.
