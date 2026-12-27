# MUG-3 Genital System Final Import Audit (2026-12-24)

- **Source batch:** `MUG-3_batch_2026-12-24_final-urogenital-1-all_1030.json` (**1,030** items)
- **Added unique new questions:** **801** (`{'case': 18, 'essay': 284, 'mcq': 499}`)
- **Skipped/merged duplicates + excluded:** **229** (`{'dup_chain_existing_mug3': 14, 'dup_of_existing_mug3': 154, 'dup_of_incoming': 60, 'excluded': 1}`)
- **MUG-3 total:** `2,547` → **`3347`** (`practice`: `2619`, `past-exams`: `728`)

## Added by Subject / Chapter

| Chapter | Subject | Added |
| :---: | :--- | :---: |
| `1` | Anatomy | **88** |
| `2` | Histology | **79** |
| `3` | Physiology | **101** |
| `4` | Biochem | **2** |
| `5` | Pathology | **305** |
| `6` | Pharma | **99** |
| `7` | Microbiology | **99** |
| `8` | Parasitology | **28** |

## Source-PDF Quirks & Adversarial Audit Fixes Applied

- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P9 | p.6`: Separated GCNIS/i(12p) from risk factors and added key clinical risks.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P10 | p.6`: Narrowed overbroad stem to germ cell tumors.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P14 | p.6`: Added embryonal mild marker elevation, LDH, and seminoma AFP rule.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P16 | p.7`: Nuanced Leydig and Sertoli hormone production.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P19 | p.7`: Fixed BPH zone to transition zone (not central zone).
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P29 | p.9`: Clarified PAP legacy status and non-specific ALP.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P37 | p.10`: Added cambium layer and strap cells.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P47 | p.12`: Moved PCOS from ovarian tumors to chronic anovulation; specified exogenous estrogen/tamoxifen.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P59 | p.14`: Fixed complete mole fertilization percentages and 46,XY dispermy.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P64 | p.15`: Fixed invasive mole metastasis claim (can metastasize to lungs/vagina with persistent villi).
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P80 | p.17`: Removed synonym from manifestations list and added classic features.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P100 | p.21`: Added cyclic mastalgia and qualified nipple discharge.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P110 | p.22`: Resolved conflict with CH5-PATH-4074 (leiomyoma = most common tumor overall).
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P112 | p.23`: Replaced 'benign disease' with proliferative disease/atypical hyperplasia, added BRCA1/2, clarified HRT.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P117 | p.24`: Clarified LCIS increases risk in both breasts.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | P120 | p.24`: Updated HER2+ prevalence to ~15–20% and softened medullary absolute.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | PE1 | p.25`: Added HPV-16 link to Bowen disease and Erythroplasia of Queyrat.
- `FINAL_UROGENITAL_1.pdf | Pathology Essays | PE7 | p.26`: Added HER2+ baseline vs targeted-therapy prognosis.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q6 | p.27`: Updated adenomyosis wording to reflect modern classification.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q11 | p.28`: Removed '(no lymphadenopathy)' giveaway parenthetical.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q40 | p.33`: Clarified PSA/PAP/ALP nuance.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q59 | p.36`: Keep intact.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q67 | p.38`: Removed memo leak and refined HGPIN follow-up.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q86 | p.41`: Replaced ambiguous 'Orchitis' distractor with 'Varicocele' and removed memo reference.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q90 | p.41`: Replaced memo caveat with concise Sertoli-cell-only syndrome explanation.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q96 | p.42`: Corrected adult unilateral cryptorchidism key from Orchiopexy (0) to Remove cryptorchid testis (2).
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q96 | p.42`: Removed meta-commentary from Q96 explanation while preserving corrected key [2].
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q107 | p.44`: Moved cervical Pap-smear koilocytosis to pathology L10 and replaced unrelated legacy distractors.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q117 | p.46`: Removed memo leak.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q118 | p.46`: Removed memo leak.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q122 | p.47`: Fixed '(Crebriform)' typo.
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q171 | p.55`: Removed clue leak in option [0].
- `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q188 | p.58`: Removed 'urethral/' (male urethral SCC favors bulbomembranous urethra).
- `FINAL_UROGENITAL_1.pdf | Predicted Pool MCQs | M3 | p.164`: Harmonized WHO spermatocytic tumor terminology.
- `FINAL_UROGENITAL_1.pdf | Predicted Pool MCQs | M15 | p.166`: Decoupled E-cadherin loss from ER+/PR+ causality.
- `FINAL_UROGENITAL_1.pdf | Official PYQ Cases | Case 6 | p.158`: Fixed Case 6 Part C Method of Spread and removed stem meta-leak.
- `FINAL_UROGENITAL_1.pdf | Official PYQ Cases | Case 8 | p.158`: Removed '(Stem completed from original fragment.)' meta-leak.
- `FINAL_UROGENITAL_1.pdf | Mock Form B Essays | FormB-E1 | p.180`: Added 46,XY and 69,XXX/XYY karyotypes.
- `FINAL_UROGENITAL_1.pdf | Mock Form B Essays | FormB-E3 | p.180`: Qualified bilaterality as higher frequency, not absolute.
- `FINAL_UROGENITAL_1.pdf | Mock Form C Essays | FormC-E2 | p.183`: Added gross features, yolk sac radioresistance, and seminoma β-hCG/LDH.
- `FINAL_UROGENITAL_1.pdf | Mock Form C Essays | FormC-E5 | p.183`: Expanded incomplete PDF key to explicitly list all 3 uterine wall layers.
- **Relocated** `MUG3-CH203-PHYS-0116`: `ch103/physiology L10` → `ch206/pharma L4`
- **Relocated** `MUG3-CH205-PATH-0063`: `ch205/pathology L15` → `ch201/anatomy L14`
- **Retired weaker existing duplicate** `MUG3-CH1-ANAT-0736` → merged into batch[434]
- **Excluded** `FINAL_UROGENITAL_1.pdf | Pathology MCQs | Q81 | p.40`: Excluded out-of-scope urinary-bladder CIS recall (Pathology Q81, PDF p.40) — Renal/Urinary Part 1 topic whose source memo admits the PDF answer key ('A: Commonly multifocal') is uncertain/incorrect (CIS cells are discohesive, not tightly cohesive).

## Key Verification Rules

- Zero duplicate IDs, zero duplicate `contentFingerprint()`, zero duplicate normalized stem+options fingerprints.
- All 37 Genital STI `Clinical` MCQs routed to Microbiology (`ch 7`), Pharmacology (`ch 6`), or Parasitology (`ch 8`) — `ch 209` (Renal Clinical) untouched at 10 items.
- `ch 101–108` (CA-1), `ch 201–209` (CA-2), and `ch 301` (Past Final Papers & Essays) preserved intact with merged `sources[]` / `repetitionCount` on matched duplicates.
