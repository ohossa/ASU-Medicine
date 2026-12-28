# How to Use ASU Portal Data Format v2

This folder contains the full plan and tooling for moving ASU Portal to a scalable one-file-per-module question bank format.

## Start here

For a Drive folder or ZIP use [local intake](../question-workflow/LOCAL_INTAKE.md). Keep raw files and evidence outside the website. Each staged batch must follow the [review workflow](../QUESTION_IMPORT_WORKFLOW.md), the [current schema](schema.md) and [batch instructions](import-workflow.md). The directory name v2 refers to the format project. The canonical schemaVersion is 1.

## Incoming batch format

Use this exact shape for smooth imports:

```json
{
  "moduleCode": "MCNS-2",
  "questions": [
    {
      "chapterTitle": "Brain Stem",
      "subject": "Anatomy",
      "topic": "Cranial Nerve Nuclei",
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

Preferred fields per question:

| Field | Required | Notes |
| --- | --- | --- |
| `chapterId` or `chapterTitle` | Yes | `chapterId` is safest. `chapterTitle` must match an existing chapter title/subtitle. |
| `subject` | Yes | One of Anatomy, Histology, Physiology, Biochemistry, Microbiology, Pathology, Pharmacology, Clinical, Parasitology, Psychiatry, Ophthalmology, ENT. |
| `topic` | Strongly recommended | The specific lecture/topic name from the syllabus (e.g. `"Bony Orbit"`, `"Lacrimal Apparatus"`). Used as the **primary** routing signal for smart auto-routing against `lectureNames`. |
| `lecture` | Strongly recommended | Verify the actual integer lecture index after routing. |
| `type` | Recommended | One of the six canonical types. Inferred only when obvious. |
| `text` | Yes | Question stem. |
| `options` | Required for MCQ/truefalse | Answer options. |
| `correctAnswer` or `correctIndex` | Required for MCQ/truefalse | `correctAnswer` can be A/B/C/D in incoming batches only. Canonical output uses `correctIndex`. |
| `explanation` | Required | Give a concise reason without citations or placeholders. |
| `modelAnswer` | Required for essay | Importer flags essays without model answers. |
| `pairs` | Required for matching | Array of `{ premise, target }`. |
| `blanks` | Required for fillblank | Correct answers in order. |
| `subQuestions` | Required for case | Validate MCQ, essay and fillblank children individually and test runtime support. |

## Duplicates and earlier IDs

Check every duplicate decision against the occurrence ledger. Existing bank IDs stay intact. An incoming duplicate can be skipped, and conflicting keys require review. Preserve dose, charge, decimal point, context and alternative order when these affect the answer. Review owner corrections before changing any base version.

## Routing

Prefer a reviewed chapter ID, subject and one-based lecture index. The importer restricts topic and content matches to the selected chapter. An explicit lecture takes precedence, and an invalid destination blocks the batch. Compare staged results to the accepted placement map, especially for similar topics in different exam periods.

## Converting future batches

Use [the conversion prompt](../CONVERSION_PROMPTS_MASTER.md) with the complete job and an up-to-date destination map. Validate every child, review the import report and compare staged content to the signed-off versions. Keep unapproved material in the job.

## Final safety checks before merging

### GIT Module Past Exam Partitions (Continuous Assessment 1 & 2)
In `MGL-3.json`, the Past Exams collection (`bankSection: "past-exams"`) is organized into dedicated Continuous Assessment partitions:
- **Continuous 1 (CA-1)**: Chapters 101–108 (`examPeriod: "ca-1"`, 670 questions across 8 subjects).
- **Continuous 2 (CA-2)**: Chapters 201–209 (`examPeriod: "ca-2"`, 247 questions across 9 subjects including Clinical GIT).
- The portal's `GitBankSelect` provides a dedicated Continuous Assessment selector allowing students to choose between CA-1 and CA-2 before choosing their practice subject.

Run these after implementation:

```bash
npm run build
```

Then manually verify:

- Module list still loads.
- MEM-2 opens.
- Mixed mode shows MCQ and essay questions.
- Microbiology subject displays correctly when present.
- New imported CNS questions appear in the correct chapter and subject.
- Duplicate questions are not shown twice.
