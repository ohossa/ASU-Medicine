# A-Plus workflow directory

Open [the handoff](../PROJECT.md) for local preview commands and sheets. Use [module sorting](../question-workflow/LOCAL_INTAKE.md) for designated downloads and [the review protocol](../question-workflow/ANTIGRAVITY.md) for existing explanations. Refresh [Graphify](GRAPH_SCOPE.md) only within the requested scope.

Prefer the strongest suitable coding or design model available under the current authorization and budget. Use deeper reasoning for state, grading, identity and data migrations. Give independent reviewers separate inputs. Report the actual tools and tests used. Do not infer model availability from a saved prompt, or allow a retired model name to block ordinary website work. Honor explicit model or workflow constraints on separate medical tasks.

Start with [AGENTS.md](../AGENTS.md) and the current request. Confirm the active checkout and read the relevant source, configuration and tests. Use [project notes](../MEMORY.md) to locate earlier decisions. If an old plan conflicts with the current request or code, identify the difference before implementing a change.

## Choose the workflow

| Task | Read first | What to verify |
| --- | --- | --- |
| Website UI | [UI workflow](../WEBSITE_UI_WORKFLOW.md), [Apple design](../.agents/skills/apple-design/SKILL.md), [branding](BRANDING.md) | Existing navigation, account state, focus, touch targets, English and Arabic layouts, light and dark appearances |
| Question banks | [Intake workflow](../QUESTION_IMPORT_WORKFLOW.md), [schema](../data-format-v2/schema.md) | Designated sources, parent and child answers, IDs, exclusions, short clinical rationales, internal evidence, conversion and runtime grading |
| Progress and storage | [Learning and recovery](LEARNING_PROGRESS_XP.md), [architecture](ARCHITECTURE_ENCYCLOPEDIA.md) | Clerk identity, Vercel authorization, D1 learning receipts, R2 progress, pending answers and recoverable backups |
| Medical cards and figures | [Portable entrypoint](medical-anki/START_HERE.md), [Anki production](../.agents/skills/medical-anki-production/SKILL.md), [image extraction](../.agents/skills/medical-image-extraction/SKILL.md) | Approved scope, source accounting, exact visual pairings, stable identity, scheduling and native imports |

Read project skills as Markdown if the host has no skill loader. Use the Supabase and PostgreSQL references only for specifically requested legacy database work. For the active portal, use the D1 schema and R2 client in `server/`.

## Tools and models

The coding model is independent of the [student tutor](../api/hint.ts) and [report triage](../server/triage-provider.ts). A change to coding instructions does not authorize changing either service or invoking a paid provider.

Graphify, Repomix, session memory, status displays and style plugins are optional. Search the repository directly. Do not install tools, rebuild generated graphs, export the checkout or write to external memory as routine setup. Keep credentials, private teaching sources and student data out of exports and reports.

## Verification and release

Run the affected checks from the relevant workflow. Record what ran, findings and limits. Inspect the diff for generated files and unrelated edits. Preserve pending work. Local checks cannot establish production status, clinical accuracy or physical-device behavior.

Follow the current publication scope. For an authorized release, use the [release checks](../WEBSITE_UI_WORKFLOW.md) and verify the exact deployment and affected data. The [October release record](RELEASE_STATUS.md) documents an earlier release only.

## Medical Anki and image-production skills

The project-local entrypoint is [medical-anki/START_HERE.md](medical-anki/START_HERE.md). Both full workflows, the copyable starting prompt, two self-contained sibling skills, validator/tests and portable ZIP are saved in the project. Codex/Claude/another AI can follow the Markdown directly without a particular plugin. See [medical-anki/VALIDATION.md](medical-anki/VALIDATION.md) for the actual scope of validation and the original forward-test finding. This workflow does not imply new-source processing, live Anki mutation, publication or pushing without user authorisation.
