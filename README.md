<p align="center">
  <img src="public/social-preview.png" alt="A-Plus — Independent Medical Study Companion" width="100%" style="max-width: 900px; border-radius: 16px;" />
</p>

# A-Plus (`A⁺`) — Independent Medical Study Companion

> **Canonical Web Platform:** [asu.codes](https://asu.codes)  
> *An independent, peer-maintained clinical study engine and question bank for medical students.*

---

## Overview

A-Plus is a free, independent student project built and maintained by Omar Hossam. Students can practise questions, inspect clinical specimens, resume sessions and review progress in English and Arabic.

Check the [module catalog](src/app/data.ts) and [bank manifest](src/app/generated/bankManifest.json) for current availability. Medical review status depends on the source and release records for each bank.

---

See [the local handoff](PROJECT.md) for AI guidance, module sheets, guest previews and checkout checks.

## Local question intake

Start with the [drop folder guide](question-workflow/LOCAL_INTAKE.md) for mixed downloads. Use the [review and import workflow](QUESTION_IMPORT_WORKFLOW.md) to verify the selected source packet. Run `npm run verify:questions` on a machine with the intake dependencies. The standard Node 24 test command also refreshes the bank manifest and checks for visible feedback templates before running the application tests.

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Motion
- **Database & Sync:** Cloudflare D1 for relational records and R2 for account progress blobs
- **Authentication:** Clerk sessions and server-side authorization
- **AI Medical Tutor:** Deployment-configured provider and model. See the [tutor adapter guide](AI_HINT_SETUP.md).
- **Deployment:** Vercel serves asu.codes and the APIs. GitHub Actions also builds and deploys the static Pages mirror.
- **Testing:** Vitest, TypeScript, the Vite production build, and browser smoke checks

---

## Quick Start

Use Node.js 24.x as specified in [package.json](package.json). The development and build hooks regenerate the manifest, version files and sitemap. Inspect generated changes before staging.

```bash
# Install dependencies
npm ci

# Start local development server
npm run dev

# Run comprehensive test suite
npm test

# Typecheck and build for production
npm run build
```

---

## Documentation & Maintainer Guides

- [Project instructions](AGENTS.md) and [workflow directory](docs/AGENT_SKILLS_AND_MEMORY_PLAYBOOK.md)
- [Question intake and verified release](QUESTION_IMPORT_WORKFLOW.md)
- [Website navigation, Apple design and release checks](WEBSITE_UI_WORKFLOW.md)
- [My Progress, session restoration and sync recovery](docs/LEARNING_PROGRESS_XP.md)
- [Cloudflare, Vercel and storage operations](docs/CLOUDFLARE_MIGRATION.md)
- [Brand identity specification & design system](docs/BRANDING.md)
- [Architecture and verification map](docs/ARCHITECTURE_ENCYCLOPEDIA.md)
- [Question schema & importer specification](data-format-v2/schema.md)
