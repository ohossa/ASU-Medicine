<p align="center">
  <img src="public/social-preview.png" alt="A-Plus — Independent Medical Study Companion" width="100%" style="max-width: 900px; border-radius: 16px;" />
</p>

# A-Plus (`A⁺`) — Independent Medical Study Companion

> **Canonical Web Platform:** [asu.codes](https://asu.codes)  
> *An independent, peer-maintained clinical study engine and question bank for medical students.*

---

## Overview

A-Plus is a high-speed, altruistic medical training portal built to solve fragmented PDF question banks. It provides chapter-by-chapter MCQs, clinical spotters, detailed explanations, and spaced repetition.

- **29,864+ Medically Audited Questions** across 42 modules (Years 1–3).
- **100% Free & Altruistic** — Zero paywalls, zero ads, zero corporate tracking.
- **Independent Student Initiative** — Built and maintained by Omar Hossam (Ain Shams Medical Student).
- **Apple Studio UI/UX** — Designed under [Apple Human Interface Guidelines](.agents/skills/apple-design/SKILL.md) for focus and high-contrast clinical scanning.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Framer Motion
- **Database & Sync:** Cloudflare D1 for relational records and R2 for account progress blobs
- **Authentication:** Clerk sessions and server-side authorization
- **AI Medical Tutor:** Deployment-configured provider and model. See the [tutor model runbook](docs/AI_TUTOR_MODEL_MIGRATION.md).
- **Deployment:** Vercel serves asu.codes and the APIs. GitHub Actions also builds and deploys the static Pages mirror.
- **Testing:** Vitest, TypeScript, the Vite production build, and browser smoke checks

---

## Quick Start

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

- [Question intake and verified release](QUESTION_IMPORT_WORKFLOW.md)
- [Website navigation, Apple design and release checks](WEBSITE_UI_WORKFLOW.md)
- [My Progress, session restoration and sync recovery](docs/LEARNING_PROGRESS_XP.md)
- [Cloudflare, Vercel and storage operations](docs/CLOUDFLARE_MIGRATION.md)
- [Brand identity specification & design system](docs/BRANDING.md)
- [Master architecture encyclopedia](docs/ARCHITECTURE_ENCYCLOPEDIA.md)
- [Question schema & importer specification](data-format-v2/schema.md)
