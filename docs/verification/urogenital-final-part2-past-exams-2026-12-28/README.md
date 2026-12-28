# Urogenital Final Part 2 Past Exams Import Report — 2026-12-28

## Source & Scope
- Source file: `Urogenital_Final_Part_2_Past_Exams.pdf` (`546` pages, `250` Q/A slide pairs)
- Destination: **`ASU-Medical-Portal`** (`src/imports/year-3/semester-1/MUG-3.json`), **Past Exams section only** (`ch 201–208` CA-2 & `ch 301` Past Final Papers & Essays; practice `ch 1–8`, `CA-1 ch 101–108`, and `CA-2 Clinical ch 209` untouched)
- Pre-import backup: `data-format-v2/backups/year-3/semester-1/MUG-3/MUG-3_2026-12-28_pre-final-part2-past-exams-import.json`
- Original `MUG-3.json` SHA-256: `be5034fed2e5ee4461693da66c3baeaac75a484f9f39a9f58ed1a45c2af45ba7`
- Updated `MUG-3.json` SHA-256: `bf56395d2d63f56f344f645503b6625e5d3e1d7a8fa8c0a286403a0e86e35375`

## Page Ledger (546 / 546 accounted)
- `500` slide content pages → `250` Q/A pairs (`0` unpaired, `0` missing blue-highlighted keys)
- `34` topic dividers + `7` subject dividers + `2` intro pages + `1` cover + `1` artwork/blank page (`p4`) + `1` closing QR (`p546`)
- All `17` image-bearing content pairs (`34` pages) were rendered and visually inspected; all were template banner images containing readable text/options (zero medical figure-dependent questions).

## Blind Independent Medical Audit (250 / 250)
Seven independent subagents reviewed **uncued** blind packets (zero PDF blue keys, zero citations) across Anatomy, Histology/Parasitology, Physiology, Microbiology, Pathology (Part 1 & Part 2), and Pharmacology:
- **248 / 250 (99.2%)** exact match to PDF blue-highlighted keys.
- **2 key/question defects caught:**
  - `FP2-027` (`p64`): both `Anterior surface` (Gray's exact phrasing) and `Apex` offered on the same stem → **excluded as ambiguous**.
  - `FP2-231` (`p504`): cites unseen institutional table and keys `Apalutamide` as an androgen receptor blocker needing corticosteroids (FDA/EMA mandate applies only to CYP17A1 inhibitor `abiraterone acetate`, covered in `FP2-248`) → **excluded (`no_correct_option`)**.
- **1 additional factual defect caught:**
  - `FP2-163` (`p362`): asks true finding in prostatic cancer and keys `Corpora amylecea in lumen` (benign/BPH finding, `<1%` inside malignant acini; adenocarcinoma shows crystalloids) → **excluded (`no_correct_option`)**.
- **Category A encoding defect caught:** `FP2-168` (`p373`) contained Cyrillic homoglyphs (`U+0430/0435/043E/0440/0441/0456`) — normalized/deduplicated into clean existing `MUG3-CH205-PATH-9306`.
- Cross-topic PDF misplacements corrected (e.g., `STDs` filed under `Perinatal`, `prostate/cervix/testis/penis/vulva` filed under `GTD/ovaries/breast`, `prostate/ED` filed under `Female fertility & Contraceptives`, `vas deferens` filed under `Female genital tract`).
- Cross-subject reroutes applied: `FP2-127` → `parasitology L2` (merged), `FP2-134` → `pharma L5` (`ch 301`), `FP2-035` → existing `MUG3-CH201-ANAT-9081`.

## Reconciliation Accounting (250 / 250)
| Status | Count | Notes |
| --- | ---: | --- |
| `ADDED_NEW` | 50 | `38` → `ch 301` (Final 2), `12` → `ch 201–207` (CA-2 Assessment 2/2020) |
| `MERGED_EXISTING` | 181 | Appended provenance to `151` unique existing `MUG-3` survivors; existing IDs, chapters, and clean wording preserved (including `MUG3-CH203-PHYS-0117` `"slightly acidic"`) |
| `MERGED_INTERNAL` | 16 | Consolidated internal duplicate pairs onto winning survivors |
| `EXCLUDED` | 3 | `FP2-027`, `FP2-163`, `FP2-231` |
| **Total** | **250** | **0 dropped without reason, 0 unrouted** |

## Post-Import `MUG-3.json` Counts
- Total: `3,464` → **`3,514` (`+50`)**
- Practice (`ch 1–8`): **`2,697` (unchanged)**
- Past Exams (`ch 101–108`, `201–209`, `301`): `767` → **`817` (`+50`)**
  - `ch 201`: `42 → 44` (`+2`)
  - `ch 202`: `14 → 17` (`+3`)
  - `ch 203`: `22 → 24` (`+2`)
  - `ch 205`: `41 → 44` (`+3`)
  - `ch 206`: `11 → 12` (`+1`)
  - `ch 207`: `32 → 33` (`+1`)
  - `ch 209`: **`10` (unchanged)**
  - `ch 301`: `254 → 292` (`+38`: `anatomy +2, histology +6, physiology +10, pathology +7, pharma +3, microbiology +8, parasitology +2`)

## Note on Earlier CI Failure (`387fe2f2`)
CI run `5211880` failed solely because `src/app/generated/bankManifest.json` had a stale SHA-256 hash after the 2-line `MUG-3.json` nested-bold fix in `387fe2f2`. Regenerating and committing `src/app/generated/bankManifest.json` resolves it cleanly.

## Verification Labels & Limits
- **Source extracted & reconciled:** Yes (`546/546` pages, `250/250` pairs, `17/17` image-bearing pairs inspected visually, plus `p64`, `p362`, `p504`).
- **Structurally valid:** Yes (`validate-banks.ts`: `42/42` valid; `audit-question-quality.ts`: `0` errors on `MUG-3.json`).
- **Medically reviewed / independently adjudicated:** Yes (7 uncued blind subagent reviews saved in the external job archive; targeted NCBI/StatPearls/CDC/WHO/FDA/ACOG/Gray's checks for nuanced and mismatched items).
- **Existing cross-chapter note:** Previously imported `Final 2` duplicates already living in `ch 201–207` were left in place to preserve stable IDs and chapter history (per `QUESTION_IMPORT_WORKFLOW.md` §8.5, §8.7).
- **Text quality limitation:** Two minor institutional/course-scoping notes (`FP2-110` textbook vs mixed modern data for OCPs & trichomoniasis; `FP2-080` merged into existing `"slightly acidic"` `MUG3-CH203-PHYS-0117`) are documented transparently in explanations.
- **UI/Device check:** Automated loader/grading/integration tests and production build executed; live browser visual QA is outside this CLI step.


## Pass 2 Adversarial 6-Angle Audit & Fixes (2026-12-28)
All 6 audit angles completed (4 independent subagent reports: Raw PDF Fidelity, Merge Fidelity 197/197, Medical Part A 27/27, Medical Part B 23/23; plus deterministic Duplicate & Taxonomy/Hygiene sweeps across the full bank after 2 subagents hit transient HTTP 429 quota limits).

- **Updated `MUG-3.json` SHA-256:** `df1789159e01d958f4e013f591dc595674d8cc1d343f3297272b7fc9f5c0bb13` (`3,631,339` bytes)
- **Net reconciliation (250 / 250):**
  - `ADDED_NEW`: `50 → 45` (`-9` missed duplicates merged into existing survivors, `+4` false merges restored as new Past Exams MCQs)
  - `MERGED_EXISTING`: `181 → 186`
  - `MERGED_INTERNAL_TO_EXISTING`: `10`, `MERGED_INTERNAL_TO_NEW`: `6` (`16` total; internal ledger target IDs resolved to canonical bank IDs)
  - `EXCLUDED`: `3` (`FP2-027`, `FP2-163`, `FP2-231`)
- **Post-Pass-2 `MUG-3.json` counts:**
  - Total: `3,514 → 3,509` (`2,323` MCQ + `1,186` essay)
  - Practice (`ch 1–8`): **`2,697` (unchanged)**
  - Past Exams: `817 → 812`
    - `ch 103`: `135 → 134` (`MUG3-CH205-PATH-0046` Assessment 2 Leydig cell tumor relocated to `ch 205 pathology L7`)
    - `ch 201`: `44` (`-1` `FP2-046` merged to `MUG3-CH1-ANAT-0729`, `+1` `MUG3-CH203-PHYS-0036` relocated from `ch 205 pathology L15`)
    - `ch 202`: `17` (`-1` `FP2-062` merged to `MUG3-CH2-HIST-9064`, `+1` `FP2-071` restored as `MUG3-CH202-HIST-9151`)
    - `ch 203`: `24`
    - `ch 205`: `44` (`-1` `PHYS-0036`, `+1` `PATH-0046`)
    - `ch 206`: `12`
    - `ch 207`: `33 → 34` (`+1` `FP2-151` restored as `MUG3-CH207-MICR-9266`)
    - `ch 208`: `5 → 6` (`+1` `FP2-111` restored as `MUG3-CH208-PARA-9210`)
    - `ch 209`: `10` (unchanged)
    - `ch 301`: `292 → 286` (`-7` duplicate consolidations, `+1` `FP2-052` restored as `MUG3-CH301-ANAT-9003`)
- **Key Pass 2 fixes:**
  - **9 missed duplicates consolidated:** `FP2-046 → MUG3-CH1-ANAT-0729`, `FP2-056 → MUG3-CH301-HIST-0001`, `FP2-062 → MUG3-CH2-HIST-9064`, `FP2-065 (+FP2-066) → MUG3-CH202-HIST-9126`, `FP2-068 → MUG3-CH202-HIST-9135`, `FP2-073 → MUG3-CH2-HIST-9026`, `FP2-084 → MUG3-CH3-PHYS-7033`, `FP2-091 → MUG3-CH3-PHYS-7031`, `FP2-118 → MUG3-CH7-MICR-0328`.
  - **4 false merges restored as new Past Exams MCQs:** `FP2-052 → MUG3-CH301-ANAT-9003`, `FP2-071 → MUG3-CH202-HIST-9151`, `FP2-111 → MUG3-CH208-PARA-9210`, `FP2-151 → MUG3-CH207-MICR-9266` (removed each occurrence's source tag from the old target).
  - **Medical & explanation fixes:** Corrected `FP2-175` (`MUG3-CH301-PATH-9382`: late age at first childbirth is a *breast* carcinoma risk factor, high parity is a cervical carcinoma co-factor); tightened option cueing & evidence notes on `FP2-054`, `055`, `064`, `075`, `079`, `083`, `086`, `088`, `097`, `101`, `105`, `107`, `108`, `109`, `110`, `114`, `129`, `134`, `135`, `137`, `145`, `146`, `147`, `148`, `157`, `177`, `198`, `201`, `207`, `212`, `215`, `218`, `220`, `241` (`CYP17A1`), `243` (Mørch NEJM 2017 / Fitzpatrick PLOS Med 2023), and `249`.
  - **Provenance honesty:** `FP2-021` (`MUG3-CH301-ANAT-9001`, blank template banner) relabeled `"Past exam (unlabeled banner)"` with en-dash `L1–L2`.
  - **Survivor & global hygiene fixes:** `26` existing survivor defects fixed (including `3` leaked `"Supplementary revision:"` / CA2 meta-notes removed in `MUG3-CH205-PATH-0288`, `MUG3-CH203-PHYS-0130`, `MUG3-CH207-MICR-9260`; `HGPIN`, `anabolic steroids`, `meiosis I`, `phyllodes`, `37°C`, `Müllerian`, and lowercase option capitalization — fixing option indices on `MUG3-CH203-PHYS-9182` and `MUG3-CH201-ANAT-9078`), `2` chapter moves (`MUG3-CH203-PHYS-0036`, `MUG3-CH205-PATH-0046`), `5` stale `topic` labels synced, `27` `repetitionCount < len(sources)` fixed, and `6` Cyrillic homoglyphs normalized in `occurrences_parsed.json` (`FP2-168`).
- **Verification note:** `src/app/generated/bankManifest.json` regenerated to match the new SHA-256; see final validation, test, build, and CI status in the commit summary.
