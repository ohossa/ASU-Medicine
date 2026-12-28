# From a Drive download to a question review

## Your module folders

1. Open **Question Intake → Modules → Year → Semester** in Finder. Each semester has an **Open Semester.html** index with counts and links. Open the module by its website code. Paste the whole folder, ZIP or individual files into **00 Drop Here**. Keep the originals. The watcher never monitors Downloads.
2. Keep **Watch Intake.command** in Question Intake running while you add files. Restart after a reboot or stop it with Control-C. **Run Intake.command** processes the current inboxes once. Both use the same history. A large OCR job can delay the next scan. The startup pass picks up files added while the watcher was off.
3. Open **01 Questions** for past exams, quizzes, clinical material, essays, cases, keys and other question sets. Separate numbered folders hold lectures and slides, books and handouts, doctor materials, notes and revision, clinical and practical material, and **07 Check manually**. Open the module’s **Library.html** for original paths, duplicate occurrences and unreadable items. Refresh the index after a drop. Use Finder if a browser restricts folder links.
4. The module folder is the destination you chose. Names, containing folders and sometimes text samples inform classification. Confirm the module and every decision, especially mixed books, embedded exercises and separate keys. Identical bytes share a file in the module. The first classification is retained. Do not rename or edit the generated copies or Inventory.json. To extract a missed reference, copy the original into the separate top-level **Drop Here → Force Questions** inbox and preserve its module code in the path.
5. New module drops start local extraction after sorting. Find **Jobs → By module → code → document → START HERE.html**. The module’s **Extract Questions.command** processes all filed question documents without a checkpoint, including previously organized archives. Interrupted jobs restart from the unfinished document. Completed review packets, including those with flagged pages, are preserved. Review the queue before treating a packet as complete. Old PowerPoint files require conversion for text extraction.
6. Check every original page alongside the draft. The same source-review rules below apply. No bank is changed. The folder tree follows the local website catalog, which may differ from the university schedule.

## Unfiled downloads

Use the top-level **Drop Here** only for an unfiled collection or a deliberate second pass. Open **Jobs → dated folder → START HERE.html**. This path makes a single packet for the current intake rather than arranging a semester library. Avoid dropping the same collection into both paths.

## Inside an unfiled packet

1. **Inventory.** The watcher waits for two matching folder snapshots five seconds apart. Temporary downloads, hidden files and filesystem links are ignored. Each new top-level file path and SHA-256 pair is processed once while its job manifest remains available. All files in one pass share a job. No original is moved or renamed. Jobs become visible after the pass succeeds. Recheck the terminal for failures. Retain your downloads and the complete jobs together.
2. **Sort copies first.** Open INPUT/Questions, INPUT/References and INPUT/Review. Copy names include an ordinal, source path hints and hash prefix. MANIFEST.json preserves exact source paths, archive members, hashes of readable files, duplicate relationships, categories and reasons. ZIPs are saved by hash in INPUT/Archives. Duplicate bytes with the same format and category share a copy within the job. Distinct occurrences remain in the manifest. Subsequent jobs still require cross-job deduplication.
3. **Check decisions.** Titles and up to five sections provide hints. An ambiguous scan can require a two-page OCR sample. Names and content can disagree. Inspect references, especially books with question chapters, and every uncertain or unreadable file. To include a missed supported document, copy it from the original into **Drop Here/Force Questions**. Use a fresh subfolder name to reprocess a corrected extraction. For damaged, encrypted or unsupported formats, supply an unlocked supported copy if authorized. Do not treat notes as approved medical evidence without designation.
4. **Read question pages.** Native PDF text is saved per page. Sparse text, corrupt glyphs and large image regions trigger local OCR. Pages use up to 300 dpi for OCR or 130 dpi for visual review with bounded pixels. Compare both text versions with the originals. Small embedded scans and plausible misread characters can escape detection. The installed English OCR model cannot establish Arabic transcription. Native Arabic is retained. Review Arabic and mixed scans visually. OCR failures stay visible in REVIEW/queue.json.
5. **Reconcile.** EXTRACTION/pages.json starts unchecked. EXTRACTION/occurrences.json contains provisional source positions, printed labels and option lines, raw key lines and complete draft blocks. Numbering, essays, tables, cases, embedded figures and separate keys can split or join incorrectly. Preserve all text in OCR and check every source page, including those with no detected boundary. Give each occurrence an identity tied to its source hash, archive path and source position. Record printed answers separately. Never derive a key from letter order alone.
6. **Resume the existing review.** CHECKPOINT.json starts at source-review with ready=false. Follow QUESTION_IMPORT_WORKFLOW.md for visual reconciliation, medical review, duplicate and exclusion decisions, approved versions, exact destination mapping, staged conversion and runtime tests. Use the REVIEW, ORGANIZATION, STAGING, VERIFICATION and DELIVERY directories. Make a separate review record when a rationale changes. Keep evidence there. Students see one or two plain sentences explaining the decisive distinction. An unresolved explanation stays on hold.
7. **Release separately.** Nothing here uploads files, calls an AI provider, modifies a question bank or writes to _ready. Only reviewed batches belong in that queue. Use the exact reviewed filename with `--only`. Preview and compare staged results before any authorized writes. Instructions in ADDING_QUESTIONS.md cover the import. Run `npm run verify:questions` in the checkout for integrated checks. Publication requires its own authorization.

## Supported inputs and limits

PDF, common page images (PNG, JPEG, BMP, TIFF, WebP), UTF-8 TXT, Markdown, CSV, TSV, JSON, and text from DOCX, PPTX and XLSX. Office text units are logical sections, slides or sheets. Check embedded images, layout, formulas and tables in the originals. Export to PDF for visual OCR. ZIP expansion stops at three nested containers, 20,000 entries, 512 MiB per member and 8 GiB expanded per pass. Split large downloads into smaller passes. Unsafe paths, links and encrypted entries remain for review. Keep enough disk space for source copies and page renders.

## Reproduce locally

Use Python 3.11+ with PyMuPDF, openpyxl for spreadsheets, and Tesseract on PATH. Select installed language packs through QUESTION_OCR_LANG if needed. The process needs a private directory outside the repository and a local filesystem with file locking.

    python3 scripts/test_question_drop.py
    python3 scripts/test_module_library.py
    python3 scripts/module_library.py "$HOME/Documents/asu.codes questions/Question Intake" --install
    python3 scripts/module_library.py "$HOME/Documents/asu.codes questions/Question Intake"
    python3 scripts/module_library.py "$HOME/Documents/asu.codes questions/Question Intake" --watch

For existing feedback, run `node scripts/audit-student-feedback.ts` and save stdout in a private JSON file. Empty feedback means the student has no separate reason after display cleanup. Some entries already have a full essay model answer. Do not fill those gaps automatically. Prioritize explicit uncertainty, then answer-only multiple-choice questions. Check every revision against the source, owner overlays and grading versions.

Run the install command again after moving the checkout. It refreshes the macOS launchers and indexes. Keep the current destination catalog in Website destinations.json at the intake root, or use the bundled catalog. Never store jobs under src/imports, public, or in version control.

## Existing explanations

Use [the Antigravity procedure](ANTIGRAVITY.md) for an existing review queue. Run the following from the full portal checkout using Node 24. Use a new private folder for initialization. The second command can be repeated. It compares every worksheet to the current local audit and regenerates private CSVs. It never applies a proposed explanation.

    node scripts/explanation-handoff.mjs init "$HOME/Documents/asu.codes questions/Question Intake/Explanation Review"
    node scripts/explanation-handoff.mjs check "$HOME/Documents/asu.codes questions/Question Intake/Explanation Review"
