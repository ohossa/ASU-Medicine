# ASU portable question workflow

For mixed folders or downloaded ZIPs, start with [local intake](LOCAL_INTAKE.md). Choose **Question Intake → Modules → year → semester → module → 00 Drop Here**. Use the top-level **Drop Here** for unfiled downloads. Open the resulting job’s **START HERE.html**. Resume from its manifest and review queue before converting to website JSON.

**Main prompt:** `../CONVERSION_PROMPTS_MASTER.md` — Portable v3. It is self-contained and can be attached to another AI chat. The essential adapted Pulse rules and website incoming JSON contract are inside; the original Pulse files are not runtime dependencies.

**User guide:** `START_TO_FINISH.md` — what to upload and the exact sequence from PDFs to a verified live release.

**Offline website context:** `website-destination-context.json` — a dated snapshot of available module/chapter/subject/lecture destinations, without question text or credentials. It substitutes for direct repository access when a chat prepares a crosswalk. Refresh it before actual import; do not treat it as a medical source or the deployed state.

**Focused extraction helper:** `../OCR_CLEANER_PROMPT.md` — optional, consistent with Portable v3. The main prompt already contains the essential extraction rules.

## Which prompt to use, in order

1. **Question PDFs:** attach `../CONVERSION_PROMPTS_MASTER.md`. The optional `../OCR_CLEANER_PROMPT.md` is a focused extraction helper; the master already includes its essential safeguards.
2. **Book and layout later:** attach [CHAPTER_ORGANIZATION_PROMPT.md](./CHAPTER_ORGANIZATION_PROMPT.md), the actual book/layout and the complete saved question job. This standalone specialist builds the exact book map, classifies by tested objective and checks lossless assembly. Use the master’s medical-QC stage before final acceptance; classification alone does not verify answers.
3. **Website integration:** use the master with the reviewed full job and current destination data. Validate and import locally, then deploy and verify when authorized.

See [START_TO_FINISH.md](./START_TO_FINISH.md) for copyable requests and all 15 steps. Only use the prompt relevant to the current stage; preserved historical prompts and backups are not additional active instructions.

## Current order

Question files first → complete visual reading/transcription and key reconciliation → extraction QA/duplicate registry → save checkpoint → book supplied later → source-based QC and exact book chapter organization → current website mapping → JSON export → staged validation → authorized local import → authorized deployment → live verification.

Book structure and repository access are NOT prerequisites for extracting the question files. Unknown final placements stay pending without changing original headings or text. Independent review and live publication require the corresponding capabilities; the prompt prepares a handoff if unavailable.

## Pulse originals and adaptations

Five unchanged original prompts are preserved under `pulse-prompts/`; `SHA256.json` verifies their contents. Portable v3 embeds their essential roles: structure building, recall-only generation, source-bound independent review, ID-manifest classification (max 50 items per batch), and conditional confirmed-gap generation. It adapts them for preservation of existing question types/option counts and website explanations.

The new user instruction to organize later supersedes the earlier chapter-first setup for this ASU pipeline. Originals remain historical reference, not conflicting automatic triggers. The referenced Coverage & Gap Analyzer instructions were not supplied; do not invent that stage or claim complete curriculum coverage from question counts.

## Backups and scope

`backups/2026-09-12/` contains the original website instructions. `backups/2026-09-12-portable-rewrite/` preserves the preceding combined version before the portable rewrite. `backups/2026-09-12-chapter-specialist/` preserves the guide/master before adding the standalone chapter prompt. Old backups are not active instructions.

The portable package contains workflow instructions and destination metadata. Its local intake command creates review packets. Website imports and publication are separate steps. Application-specific support must be checked by the integrating agent at import time.

## Refresh the portable workflow

From the website checkout, run `python3 scripts/package_question_workflow.py /private/path/new-workflow.zip`. This refreshes the offline map from the local banks and packages the active workflow with a file checksum list. Use a new filename and keep private review jobs separate. Verify current hashes at import time.
