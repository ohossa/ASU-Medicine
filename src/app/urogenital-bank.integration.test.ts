import { describe, it, expect } from 'vitest';
import importedBank from '../imports/year-3/semester-1/MUG-3.json';
import { ensureDataLoaded, getChaptersForModuleAndMode, findQuestionById } from './data';
import { checkAnswerCorrect } from './utils/quiz';

interface PreparedQuestion {
  id: string;
  type: string;
  lecture: number;
  text: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  [key: string]: any;
}

const bank = importedBank as unknown as {
  meta: { moduleCode: string; creditPoints: number; totalMarks: number };
  chapters: Array<{
    id: number;
    title: string;
    bankSection?: 'practice' | 'past-exams';
    examPeriod?: 'ca-1' | 'ca-2';
    subjects: Array<{
      id: string;
      name: string;
      lectureNames: string[];
      lectureCount: number;
      questions: PreparedQuestion[];
    }>;
  }>;
};

const rawQuestions = bank.chapters.flatMap((c) =>
  c.subjects.flatMap((s) => s.questions),
);

describe('Integrated Urogenital question bank (MUG-3)', () => {
  it('loads module data successfully with active chapters', async () => {
    await ensureDataLoaded();
    const chapters = getChaptersForModuleAndMode('MUG-3', 'mixed');
    expect(chapters.length).toBeGreaterThan(0);
    const totalLoaded = chapters.reduce(
      (sum, c) => sum + c.subjects.reduce((s, sub) => s + sub.questions.length, 0),
      0,
    );
    expect(totalLoaded).toBe(rawQuestions.length);
  });

  it('validates canonical question counts and metadata', () => {
    expect(bank.meta.moduleCode).toBe('MUG-3');
    expect(bank.meta.creditPoints).toBe(10);
    expect(bank.meta.totalMarks).toBe(200);
    expect(rawQuestions.length).toBe(3509);
  });

  it('guarantees unique and well-formatted question IDs', () => {
    const ids = rawQuestions.map((q) => q.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);

    for (const q of rawQuestions) {
      expect(q.id).toMatch(/^MUG3-CH\d+-[A-Z]{4}-\d{4}$/);
    }
  });

  it('grades every question correctly via shared quiz utility', () => {
    for (const q of rawQuestions) {
      expect(['mcq', 'essay', 'truefalse', 'matching', 'case']).toContain(q.type);
      if (q.type === 'mcq') {
        expect(Array.isArray(q.options)).toBe(true);
        expect(q.options!.length).toBeGreaterThanOrEqual(2);
        expect(Number.isInteger(q.correctIndex)).toBe(true);
        expect(q.correctIndex!).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex!).toBeLessThan(q.options!.length);

        // Check grading function
        expect(checkAnswerCorrect(q as any, q.correctIndex!), `${q.id} correct`).toBe(true);
        const wrongIndex = (q.correctIndex! + 1) % q.options!.length;
        expect(checkAnswerCorrect(q as any, wrongIndex), `${q.id} wrong`).toBe(false);
      } else if (q.type === 'essay') {
        expect(typeof q.modelAnswer).toBe('string');
        expect(q.modelAnswer!.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('verifies non-empty, high-quality medical explanations for all questions', () => {
    for (const q of rawQuestions) {
      expect(typeof q.explanation).toBe('string');
      expect(q.explanation!.trim().length).toBeGreaterThan(5);
      expect(q.explanation).not.toMatch(/^(?:FLAG|READY|See above|Pending|To be added)\.?$/i);
    }
  });

  it('partitions chapters into practice and past-exams sections correctly', () => {
    const practiceChapters = bank.chapters.filter(
      (c) => (c.bankSection ?? 'practice') === 'practice',
    );
    const pastChapters = bank.chapters.filter((c) => c.bankSection === 'past-exams');

    expect(practiceChapters.length).toBe(8); // 8 Core Disciplines
    expect(pastChapters.length).toBeGreaterThan(0);

    const practiceCount = practiceChapters.reduce(
      (sum, c) => sum + c.subjects.reduce((s, sub) => s + sub.questions.length, 0),
      0,
    );
    const pastCount = pastChapters.reduce(
      (sum, c) => sum + c.subjects.reduce((s, sub) => s + sub.questions.length, 0),
      0,
    );

    expect(practiceCount).toBe(2697);
    expect(pastCount).toBe(812);
    expect(practiceCount + pastCount).toBe(rawQuestions.length);
  });

  it('ensures all questions map to valid syllabus lectures', () => {
    for (const chapter of bank.chapters) {
      for (const subject of chapter.subjects) {
        for (const q of subject.questions) {
          expect(q.lecture).toBeGreaterThanOrEqual(1);
          expect(q.lecture).toBeLessThanOrEqual(subject.lectureCount);
        }
      }
    }
  });

  it('loads restored practice and past-exam versions with the reviewed keys and rubric', async () => {
    await ensureDataLoaded();
    const filtration = findQuestionById('MUG3-CH2-HIST-0022')?.question;
    expect(filtration?.modelAnswer).toContain('Oncotic pressure rises along the capillary');

    const syphilis = findQuestionById('MUG3-CH6-PHAR-0334')?.question;
    expect(syphilis).toMatchObject({ type: 'truefalse', correctIndex: 0 });
    expect(checkAnswerCorrect(syphilis!, 0)).toBe(true);
    expect(checkAnswerCorrect(syphilis!, 1)).toBe(false);

    const conivaptan = findQuestionById('MUG3-CH106-PHAR-0504');
    const question = conivaptan?.question;
    expect(question?.options?.[question.correctIndex!]).toBe('It increases urinary free-water loss.');
    expect(conivaptan?.chapter.id).toBe(301);
    expect(conivaptan?.subjectName).toBe('Pharmacology');

    const bun = findQuestionById('MUG3-CH203-PHYS-0066');
    expect(bun?.chapter.id).toBe(301);
    expect(bun?.subjectName).toBe('Biochemistry');
    expect(bun?.question.lecture).toBe(3);
  });

  it('loads the corrected bladder landmark and keeps its duplicate absent', async () => {
    await ensureDataLoaded();
    const landmark = findQuestionById('MUG3-CH1-ANAT-0590');
    const question = landmark?.question;
    expect(question?.options?.[question.correctIndex!]).toBe('Interureteric ridge');
    expect(checkAnswerCorrect(question!, 1)).toBe(true);
    expect(checkAnswerCorrect(question!, 0)).toBe(false);
    expect(landmark?.chapter.id).toBe(1);
    expect(findQuestionById('MUG3-CH1-ANAT-0828')).toBeNull();
  });

  it('loads the restored anatomy and histology questions in their reviewed topics', async () => {
    await ensureDataLoaded();
    const reviewed = [
      ['MUG3-CH1-ANAT-0748', 1, 12, 'The number varies. Direct studies commonly report 5–9 openings.'],
      ['MUG3-CH2-HIST-0546', 2, 4, 'Gap junctions'],
    ] as const;
    for (const [id, chapterId, lecture, answer] of reviewed) {
      const found = findQuestionById(id);
      expect(found?.chapter.id).toBe(chapterId);
      expect(found?.question.lecture).toBe(lecture);
      const question = found!.question;
      expect(question.options?.[question.correctIndex!]).toBe(answer);
      for (const index of question.options!.keys()) {
        expect(checkAnswerCorrect(question, index)).toBe(index === question.correctIndex);
      }
    }
    const anomaly = findQuestionById('MUG3-CH1-ANAT-0521');
    expect(anomaly?.chapter.id).toBe(1);
    expect(anomaly?.question).toMatchObject({ type: 'essay', lecture: 15 });
    expect(anomaly?.question.modelAnswer).toBe(
      'Bicornuate uterus results from incomplete fusion of the paired Müllerian ducts. In septate uterus the ducts fuse, but the intervening septum is incompletely resorbed.',
    );
  });

  it('loads the newly restored pathology, biochemistry, and pharmacology questions', async () => {
    await ensureDataLoaded();
    const reviewedMcqs = [
      ['MUG3-CH5-PATH-5020', 5, 5, 'Impaired venous drainage through the left testicular vein'],
      ['MUG3-CH6-PHAR-0605', 6, 1, 'Its effect on water excretion has a delayed, variable onset.'],
    ] as const;
    for (const [id, chapterId, lecture, answer] of reviewedMcqs) {
      const found = findQuestionById(id);
      expect(found?.chapter.id).toBe(chapterId);
      expect(found?.question.lecture).toBe(lecture);
      const question = found!.question;
      expect(question.options?.[question.correctIndex!]).toBe(answer);
      for (const index of question.options!.keys()) {
        expect(checkAnswerCorrect(question, index)).toBe(index === question.correctIndex);
      }
    }
    const enzyme = findQuestionById('MUG3-CH4-BIOC-0042');
    expect(enzyme?.chapter.id).toBe(4);
    expect(enzyme?.question).toMatchObject({
      type: 'essay', lecture: 2, modelAnswer: 'Steroid 21-hydroxylase deficiency.',
    });
    const tumor = findQuestionById('MUG3-CH5-PATH-0095');
    expect(tumor?.chapter.id).toBe(5);
    expect(tumor?.question).toMatchObject({
      type: 'essay', lecture: 7,
      modelAnswer: 'Increased tumor aromatase activity converts more androgens to estrogens. Estrogens stimulate breast glandular growth.',
    });
  });

  it('loads the restored recalls in the matching exam period, subject, and topic', async () => {
    await ensureDataLoaded();
    const reviewed = [
      ['MUG3-CH105-PATH-0088', 301, 'Anatomy & Embryology', 4, 'inferior vesical artery'],
      ['MUG3-CH101-ANAT-0017', 301, 'Clinical Pathology & Multidisciplinary Finals', 6, 'Pressure builds upstream'],
    ] as const;
    for (const [id, chapterId, subjectName, lecture, answerExcerpt] of reviewed) {
      const found = findQuestionById(id);
      expect(found?.chapter.id).toBe(chapterId);
      expect(found?.subjectName).toBe(subjectName);
      expect(found?.question).toMatchObject({ type: 'essay', lecture });
      expect(found?.question.modelAnswer).toContain(answerExcerpt);
    }
    const proteus = findQuestionById('MUG3-CH103-PHYS-0108');
    expect(proteus?.chapter.id).toBe(107);
    expect(proteus?.subjectName).toBe('Microbiology');
    expect(proteus?.question).toMatchObject({ type: 'mcq', lecture: 1, correctIndex: 3 });
    const question = proteus!.question;
    expect(question.options?.[question.correctIndex!]).toBe('Positive and negative');
    for (const index of question.options!.keys()) {
      expect(checkAnswerCorrect(question, index)).toBe(index === question.correctIndex);
    }
  });

  it('keeps unresolved review holds out of the student bank', () => {
    for (const id of [
      'MUG3-CH1-ANAT-0055',
      'MUG3-CH6-PHAR-0603',
      'MUG3-CH105-PATH-0056',
      'MUG3-CH205-PATH-0077',
    ]) {
      expect(rawQuestions.some((question) => question.id === id)).toBe(false);
      expect(findQuestionById(id)).toBeNull();
    }
  });

  it('loads the corrected owner questions and all ten deduplicated CA2 clinical MCQs', () => {
    const clinical = bank.chapters.find((chapter) => chapter.id === 209)!;
    expect(clinical).toMatchObject({ bankSection: 'past-exams', examPeriod: 'ca-2' });
    const questions = clinical.subjects[0].questions;
    expect(questions).toHaveLength(10);
    const sourceNumbers = questions.flatMap((question) => question.sources)
      .flatMap((source: string) => {
        const match = /^CA2 clinical bank .* Q(\d+),/.exec(source);
        return match ? [Number(match[1])] : [];
      });
    expect(sourceNumbers.sort((a: number, b: number) => a - b))
      .toEqual(Array.from({ length: 14 }, (_, index) => index + 1));

    for (const raw of questions) {
      const found = findQuestionById(raw.id);
      expect(found?.chapter.id).toBe(209);
      expect(found?.question).toMatchObject({
        lecture: raw.lecture, options: raw.options, correctIndex: raw.correctIndex, explanation: raw.explanation,
      });
      for (const index of raw.options!.keys()) {
        expect(checkAnswerCorrect(found!.question, index)).toBe(index === raw.correctIndex);
      }
    }

    const inferiorVesical = findQuestionById('MUG3-CH1-ANAT-0361')?.question;
    expect(inferiorVesical?.correctIndex).toBe(1);
    const ischioanal = findQuestionById('MUG3-CH1-ANAT-0459')?.question;
    expect(ischioanal?.options?.[ischioanal.correctIndex!]).toBe('Obturator internus');
    expect(ischioanal?.explanation).toContain('lateral wall');
    expect(findQuestionById('MUG3-CH105-PATH-0520')?.chapter.id).toBe(209);

    const corrections = [
      ['MUG3-CH205-PATH-9295', 205, 'Crowded small glands with prominent nucleoli and no basal layer'],
      ['MUG3-CH205-PATH-0288', 201, 'Prostatic urethra'],
      ['MUG3-CH208-PARA-9209', 208, 'Granulomatous inflammation and remodeling around trapped eggs'],
      ['MUG3-CH205-PATH-0343', 207, 'Lowers vaginal pH and limits pathogen growth'],
      ['MUG3-CH207-MICR-9260', 207, 'Encephalitis'],
      ['MUG3-CH203-PHYS-0130', 207, 'Trichomonas trophozoites'],
      ['MUG3-CH205-PATH-9286', 205, 'Sertoli cells'],
    ] as const;
    for (const [id, chapterId, answer] of corrections) {
      const found = findQuestionById(id);
      expect(found?.chapter.id).toBe(chapterId);
      const question = found!.question;
      expect(question.options?.[question.correctIndex!]).toBe(answer);
      expect(checkAnswerCorrect(question, question.correctIndex!)).toBe(true);
    }
  });

  it('verifies December 2026 FINAL UROGENITAL 1 import (775 primary after Pass 2 deduplication, audited fixes)', () => {
    const imported = rawQuestions.filter((q) =>
      Array.isArray(q.sources) && q.sources.some((s: string) => s.startsWith('FINAL_UROGENITAL_1.pdf')),
    );
    expect(imported.length).toBeGreaterThanOrEqual(775);

    const addedOnly = rawQuestions.filter((q) =>
      Array.isArray(q.sources) && q.sources[0]?.startsWith('FINAL_UROGENITAL_1.pdf'),
    );
    expect(addedOnly.length).toBe(775);

    // Excluded out-of-scope urinary-bladder CIS recall with erroneous memo key
    expect(rawQuestions.some((q) => /CIS of urinary bladder EXCEPT/i.test(q.text))).toBe(false);

    // Corrected adult unilateral cryptorchidism key (orchiectomy / remove cryptorchid testis) without meta-leak
    const crypt = addedOnly.find((q) => /38yo man, left inguinal cryptorchid testis/i.test(q.text));
    expect(crypt).toBeDefined();
    expect(crypt!.correctIndex).toBe(2);
    expect(crypt!.options![2]).toMatch(/Remove cryptorchid testis/i);
    expect(crypt!.explanation).not.toMatch(/memo|ambiguous source PDF/i);

    // Cleaned blue-dome cysts breast item (merged survivor with apocrine metaplasia)
    const blueDome = addedOnly.find((q) => /blue-dome/i.test(q.text) && q.type === 'mcq');
    expect(blueDome).toBeDefined();
    expect(blueDome!.text).not.toMatch(/Wait/i);
    expect(blueDome!.text).toMatch(/breast/i);

    // Expanded Form C uterine wall layers model answer
    const uterineLayers = addedOnly.find((q) => /List the 3 layers of the uterine wall/i.test(q.text));
    expect(uterineLayers).toBeDefined();
    expect(uterineLayers!.modelAnswer).toMatch(/Endometrium.*Myometrium.*Perimetrium/is);

    // Critical 6-agent medical accuracy regression checks
    const tunica = addedOnly.find((q) => /testicular coat is absent posteriorly/i.test(q.text));
    expect(tunica?.options?.[tunica.correctIndex!]).toBe('Tunica vaginalis (visceral layer)');

    const erection = addedOnly.find((q) => /SOMATIC nerve impulses from lower lumbar/i.test(q.text));
    expect(erection?.explanation).toMatch(/sacral S2–S4/i);

    const lhPeak = addedOnly.find((q) => /hours after the LH peak/i.test(q.text));
    expect(lhPeak).toBeDefined();
    expect(lhPeak?.explanation).not.toMatch(/memo/i);

    const orchiopexy = addedOnly.find((q) => /orchiopexy.*before age/i.test(q.text));
    expect(orchiopexy?.options?.[orchiopexy.correctIndex!]).toBe('1 year');

    const fertilin = addedOnly.find((q) => /integrins on the oocyte plasma membrane/i.test(q.text));
    expect(fertilin?.options?.[fertilin.correctIndex!]).toBe('Fertilin');

    const colostrum = addedOnly.find((q) => /Spotter 10 — First Milk After Labor/i.test(q.text));
    expect(colostrum?.text).toMatch(/LOW in fat and lactose/i);

    const ergot = addedOnly.find((q) => /ergot alkaloids.*2nd-line uterotonic/i.test(q.text));
    expect(ergot?.options?.[ergot.correctIndex!]).not.toMatch(/less toxic/i);

    const smokerCase = addedOnly.find((q) => q.type === 'case' && /rifampicin for latent tuberculosis/i.test(q.text));
    expect(smokerCase?.subQuestions?.[2]?.modelAnswer).toMatch(/Copper IUD/i);
    expect(smokerCase?.subQuestions?.[2]?.modelAnswer).toMatch(/avoid POP/i);

    const enza = addedOnly.find((q) => /carries a notable risk of seizures/i.test(q.text));
    expect(enza?.explanation).toMatch(/Abiraterone.*prednisone/i);

    const trichPreg = addedOnly.find((q) => /Trichomonas vaginalis infection be treated during pregnancy/i.test(q.text));
    expect(trichPreg?.options?.[trichPreg.correctIndex!]).toMatch(/safe in all trimesters/i);

    const gbs = addedOnly.find((q) => /main predisposing factor for early-onset neonatal Group B Streptococcus/i.test(q.text));
    expect(gbs?.explanation).toMatch(/36 0\/7–37 6\/7/);
    expect(gbs?.explanation).toMatch(/screen-negative mothers/i);

    const latentSyph = addedOnly.find((q) => /recommended treatment for latent syphilis in a pregnant female/i.test(q.text));
    expect(latentSyph?.explanation).not.toMatch(/ampicillin/i);

    // Invasive mole survivor (merged into full comparison table MUG3-CH5-PATH-9369)
    const invasiveMole = findQuestionById('MUG3-CH5-PATH-9369')?.question;
    expect(invasiveMole?.modelAnswer).toMatch(/lungs & vagina/i);

    const endomHyp = addedOnly.find((q) => /Causes of endometrial hyperplasia/i.test(q.text));
    expect(endomHyp?.modelAnswer).toMatch(/chronic anovulation.*PCOS/i);

    const targetoid = addedOnly.find((q) => q.type === 'case' && /Targetoid Pattern Case/i.test(q.text));
    expect(targetoid?.subQuestions?.[2]?.modelAnswer).toMatch(/serosal surfaces/i);
    expect(targetoid?.text).not.toMatch(/Stem completed/i);

    const penileScc = addedOnly.find((q) => /Most common site of primary penile squamous cell carcinoma/i.test(q.text));
    expect(penileScc).toBeDefined();

    const koilo = findQuestionById(addedOnly.find((q) => /Koilocytosis.*Pap smear/i.test(q.text))!.id);
    expect(koilo?.chapter.id).toBe(5);
    expect(koilo?.question.lecture).toBe(10);
    expect(koilo?.question.options?.[koilo.question.correctIndex!]).toBe('Human papillomavirus (HPV)');

    // Lossy merge Mi10 restored (treatment in contrast essay)
    const vagContrast = addedOnly.find((q) => /Contrast Candidiasis, Bacterial Vaginosis, and Trichomoniasis/i.test(q.text));
    expect(vagContrast?.text).toMatch(/treatment/i);
    expect(vagContrast?.modelAnswer).toMatch(/fluconazole/i);

    // Zero non-table inline ' | ' pipes, zero raw float marks, zero memo/editorial leaks in added items
    for (const q of addedOnly) {
      if (q.type === 'essay') {
        for (const line of String(q.modelAnswer).split(/\r?\n/)) {
          const trimmed = line.trim();
          if (trimmed.includes(' | ')) {
            expect(trimmed.startsWith('|') && trimmed.endsWith('|'), `${q.id} inline pipe: ${trimmed}`).toBe(true);
          }
        }
        expect(q.explanation).not.toMatch(/^Key points \(/i);
      }
      expect(`${q.text} ${q.explanation}`).not.toMatch(/\bmemo\b|Original PDF uses|Stem completed|Dr\.\s*(?:Hegazy|Abdelhamid|Youssef)|PYQ recall/i);
    }

    // Taxonomy & schema sync checks
    const ch209 = bank.chapters.find((c) => c.id === 209)!;
    expect(ch209.subjects[0].questions).toHaveLength(10);
    const ch301Path = bank.chapters.find((c) => c.id === 301)!.subjects.find((s) => s.id === 'pathology')!;
    expect(ch301Path.lectureCount).toBe(15);
    expect(ch301Path.lectureNames[14]).toBe('Diseases of the Vulva and Vagina');
    expect(findQuestionById('MUG3-CH205-PATH-0063')?.chapter.id).toBe(201);
    expect(findQuestionById('MUG3-CH203-PHYS-0116')?.chapter.id).toBe(206);
    expect(findQuestionById('MUG3-CH1-ANAT-0736')).toBeNull();
    expect(bank.chapters.find((c) => c.id === 4)!.subjects[0].questions.filter((q) => q.sources?.[0]?.startsWith('FINAL_UROGENITAL_1.pdf'))).toHaveLength(2);
    expect(bank.chapters.find((c) => c.id === 7)!.subjects[0].questions.filter((q) => q.sources?.[0]?.startsWith('FINAL_UROGENITAL_1.pdf') && q.lecture === 1)).toHaveLength(7);
  });

  it('verifies December 2026 UrogenitalEssay part 2 import (zero duplicates, all Past Exams in ch 301, 3-agent medical fixes)', () => {
    const part2Touched = rawQuestions.filter((q) =>
      Array.isArray(q.sources) && q.sources.some((s: string) => s.startsWith('UrogenitalEssay part 2.pdf')),
    );
    expect(part2Touched.length).toBeGreaterThanOrEqual(300);

    const part2New = rawQuestions.filter((q) =>
      Array.isArray(q.sources) && q.sources[0]?.startsWith('UrogenitalEssay part 2.pdf'),
    );
    expect(part2New.length).toBe(177);

    // Every Past Exam-badged item from Part 2 MUST live in ch 301 (never practice ch 1-8 or CA MCQ chapters)
    const ch301Ids = new Set(
      bank.chapters.find((c) => c.id === 301)!.subjects.flatMap((s) => s.questions.map((q) => q.id)),
    );
    for (const q of part2Touched) {
      const hasPart2PastExam = q.sources.some(
        (s: string) => s.startsWith('UrogenitalEssay part 2.pdf') && /Past Exam/.test(s),
      );
      if (hasPart2PastExam) {
        expect(ch301Ids.has(q.id), `${q.id} with Part 2 Past Exam badge must be in ch 301`).toBe(true);
      }
      const blob = JSON.stringify(q);
      expect(blob, `${q.id} <br> leak`).not.toMatch(/<br\s*\/?>/i);
      expect(blob, `${q.id} MedCortex leak`).not.toMatch(/MedCortex|Urogenital Part 2/i);
      expect(blob, `${q.id} typography defect`).not.toMatch(/S- chromosomes|d- chromosomes|S- phase|tubulo- alveolar|glycogen- rich|high- grade|Hepatosplenomegal y|foul- smelling|Trussel\b|Trusselll/);
      expect(blob, `${q.id} Cowdry B`).not.toMatch(/Cowdry type B/i);
      expect(blob, `${q.id} metronidazole CI`).not.toMatch(/metronidazole is contraindicated/i);
      expect(blob, `${q.id} ceftriaxone 250mg`).not.toMatch(/Ceftriaxone 250 mg/i);
      expect(blob, `${q.id} invasive mole`).not.toMatch(/Does NOT metastasize/i);
      expect(blob, `${q.id} Colles fascia lata`).not.toMatch(/laterally to the fascia lata/i);
      if (q.type === 'essay') {
        expect(q.explanation!.trim()).not.toBe(String(q.modelAnswer).trim());
        for (const line of String(q.modelAnswer).split(/\r?\n/)) {
          const trimmed = line.trim();
          if (trimmed.includes(' | ')) {
            expect(trimmed.startsWith('|') && trimmed.endsWith('|'), `${q.id} inline pipe`).toBe(true);
          }
        }
      }
    }

    // Relocated ch 301 Past Exam cases (C1-C8) + merged twins absent from practice ch 1-8
    for (const id of [
      'MUG3-CH5-PATH-9287', 'MUG3-CH5-PATH-9288', 'MUG3-CH5-PATH-9289', 'MUG3-CH5-PATH-9290',
      'MUG3-CH5-PATH-9291', 'MUG3-CH5-PATH-9292', 'MUG3-CH3-PHYS-7093', 'MUG3-CH5-PATH-9293',
      'MUG3-CH8-PARA-7001', 'MUG3-CH6-PHAR-7002', 'MUG3-CH1-ANAT-7003',
    ]) {
      expect(findQuestionById(id)?.chapter.id, `${id} should be in ch 301`).toBe(301);
    }
    for (const dropped of ['MUG3-CH1-ANAT-0056', 'MUG3-CH1-ANAT-0883', 'MUG3-CH3-PHYS-7006', 'MUG3-CH5-PATH-9003']) {
      expect(findQuestionById(dropped)).toBeNull();
    }

    // Key medical corrections verified across Part 2 new & relocated survivors
    expect(findQuestionById('MUG3-CH3-PHYS-7093')?.question.subQuestions?.[0]?.modelAnswer).toMatch(/pseudodecidualization/i);
    expect(findQuestionById('MUG3-CH5-PATH-9293')?.question.subQuestions?.[1]?.modelAnswer).not.toMatch(/stale fish/i);
    expect(findQuestionById('MUG3-CH1-ANAT-7003')?.question.modelAnswer).toMatch(/ischiopubic rami/i);
    expect(findQuestionById('MUG3-CH6-PHAR-7002')?.question.modelAnswer).toMatch(/NOT prostate cancer/i);
    expect(findQuestionById('MUG3-CH8-PARA-7001')?.question.modelAnswer).toMatch(/500 mg PO BID × 7 days/i);
    expect(findQuestionById('MUG3-CH7-MICR-7012')?.question.modelAnswer).toMatch(/36 0\/7–37 6\/7/);
    expect(findQuestionById('MUG3-CH2-HIST-0296')?.question.modelAnswer).toMatch(/lactate/i);
    expect(findQuestionById('MUG3-CH8-PARA-7003')?.question.modelAnswer).toMatch(/RAISED/);

    // 7 new integrated cases (C9-C15) exist in practice with structured subQuestions
    const newCases = part2New.filter((q) => q.type === 'case');
    expect(newCases).toHaveLength(7);
    for (const c of newCases) {
      expect(c.subQuestions.length).toBeGreaterThanOrEqual(3);
    }
    expect(findQuestionById(newCases.find((c) => /Case 15/.test(c.text))!.id)?.chapter.id).toBe(7);

    // Zero duplicate IDs and valid ch 301 parasitology addition (32 net Final 2 MCQs added Dec 28 after Pass 2 audit)
    const ch301 = bank.chapters.find((c) => c.id === 301)!;
    expect(ch301.subjects.reduce((sum, s) => sum + s.questions.length, 0)).toBe(286);
    expect(ch301.subjects.find((s) => s.id === 'parasitology')!.questions).toHaveLength(3);

    // Pass 2 adversarial 6-agent audit regressions (dedup, routing, medical accuracy, formatting)
    for (const dropped of [
      'MUG3-CH205-PATH-0118', 'MUG3-CH1-ANAT-0097', 'MUG3-CH2-HIST-9008', 'MUG3-CH5-PATH-9011',
      'MUG3-CH1-ANAT-7086', 'MUG3-CH3-PHYS-7098', 'MUG3-CH5-PATH-9297', 'MUG3-CH5-PATH-9279',
      'MUG3-CH1-ANAT-7075', 'MUG3-CH2-HIST-9075', 'MUG3-CH3-PHYS-9222', 'MUG3-CH5-PATH-9020',
    ]) {
      expect(findQuestionById(dropped), `${dropped} should be merged/removed`).toBeNull();
    }
    for (const id of ['MUG3-CH1-ANAT-9101', 'MUG3-CH1-ANAT-9102', 'MUG3-CH1-ANAT-9103', 'MUG3-CH1-ANAT-9104', 'MUG3-CH1-ANAT-9105']) {
      expect(findQuestionById(id)?.question.lecture, `${id} pelvic diaphragm -> L8`).toBe(8);
    }
    expect(findQuestionById('MUG3-CH7-MICR-7006')?.chapter.id).toBe(6);
    expect(findQuestionById('MUG3-CH7-MICR-7006')?.question.lecture).toBe(5);
    expect(findQuestionById('MUG3-CH1-ANAT-9129')?.question.lecture).toBe(10);
    expect(findQuestionById('MUG3-CH1-ANAT-7001')?.chapter.id).toBe(301);
    expect(findQuestionById('MUG3-CH1-ANAT-7001')?.question.lecture).toBe(10);
    expect(findQuestionById('MUG3-CH1-ANAT-7003')?.question.lecture).toBe(9);
    expect(findQuestionById('MUG3-CH5-PATH-9048')?.question.modelAnswer).toMatch(/Actinomyces/i);
    expect(findQuestionById('MUG3-CH1-ANAT-0149')?.question.modelAnswer).toMatch(/supporting factors/i);
    expect(findQuestionById('MUG3-CH2-HIST-0058')?.question.modelAnswer).toMatch(/Mucosa.*Musculosa.*Adventitia/is);
    expect(findQuestionById('MUG3-CH301-HIST-9169')?.question.modelAnswer).toMatch(/Basal lamina.*fetal capillary/i);
    expect(findQuestionById('MUG3-CH5-PATH-9021')?.question.modelAnswer).toMatch(/Mixed Germ Cell Tumors/i);
    expect(findQuestionById('MUG3-CH5-PATH-9299')?.question.modelAnswer).not.toMatch(/paternal only, paternal only/i);
    expect(findQuestionById('MUG3-CH205-PATH-0123')?.question.modelAnswer).toMatch(/HPV \*\*DNA\*\* integrates/i);
    expect(findQuestionById('MUG3-CH3-PHYS-0257')?.question.modelAnswer).toMatch(/human growth hormone/i);
    expect(findQuestionById('MUG3-CH3-PHYS-0169')?.question.modelAnswer).not.toMatch(/4\.0–5\.0/);
    expect(findQuestionById('MUG3-CH3-PHYS-0173')?.question.explanation).not.toMatch(/coagulate/i);
    expect(findQuestionById('MUG3-CH3-PHYS-0233')?.question.modelAnswer).toMatch(/normogonadotropic/i);
    expect(findQuestionById('MUG3-CH3-PHYS-0180')?.question.modelAnswer).toMatch(/potassium excretion/i);
    expect(findQuestionById('MUG3-CH2-HIST-9156')?.question.modelAnswer).toMatch(/slightly acidic/i);
    expect(findQuestionById('MUG3-CH7-MICR-7095')?.question.modelAnswer).toMatch(/2–5 days.*5–14 days/is);
    expect(findQuestionById('MUG3-CH8-PARA-7004')?.question.modelAnswer).toMatch(/Complications:/i);
    expect(findQuestionById('MUG3-CH5-PATH-9386')?.question.subQuestions?.[1]?.modelAnswer).toMatch(/~1–5%/);
    expect(findQuestionById('MUG3-CH1-ANAT-0086')?.question.modelAnswer).not.toMatch(/Urethral, deep & dorsal arteries/);
    expect(findQuestionById('MUG3-CH1-ANAT-9123')?.question.modelAnswer).toMatch(/do NOT pierce the perineal membrane/i);
    expect(findQuestionById('MUG3-CH1-ANAT-0106')?.question.modelAnswer).toMatch(/External iliac artery and vein[\s\S]*Obliterated umbilical/);
  });

  it('verifies December 2026 Urogenital_Final_Part_2_Past_Exams import (45 net unique Past Exams MCQs after Pass 2 6-angle audit)', () => {
    const srcPrefix = 'Urogenital_Final_Part_2_Past_Exams.pdf';
    const touched = rawQuestions.filter((q) =>
      Array.isArray(q.sources) && q.sources.some((s: string) => s.startsWith(srcPrefix)),
    );
    expect(touched.length).toBeGreaterThanOrEqual(200);

    const added = rawQuestions.filter((q) =>
      Array.isArray(q.sources) && q.sources[0]?.startsWith(srcPrefix),
    );
    expect(added).toHaveLength(45);

    // Every new question must reside in bankSection === 'past-exams' (ch 201-208 or ch 301), never practice ch 1-8
    const pastExamIds = new Set(
      bank.chapters
        .filter((c) => c.bankSection === 'past-exams')
        .flatMap((c) => c.subjects.flatMap((s) => s.questions.map((q) => q.id))),
    );
    for (const q of added) {
      expect(pastExamIds.has(q.id), `${q.id} must live in past-exams`).toBe(true);
      expect(q.type).toBe('mcq');
      expect(q.options).toHaveLength(5);
      expect(q.explanation!.trim().length).toBeGreaterThanOrEqual(25);
      const blob = JSON.stringify(q);
      expect(blob, `${q.id} Cyrillic homoglyph`).not.toMatch(/[\u0400-\u04ff]/);
      expect(blob, `${q.id} HTML break`).not.toMatch(/<br\s*\/?>/i);
      expect(blob, `${q.id} placeholder`).not.toMatch(/Review the related lecture material/i);
      expect(checkAnswerCorrect(q as any, q.correctIndex!), `${q.id} grading`).toBe(true);
    }

    // Zero leaked editorial meta-notes anywhere in MUG-3
    for (const q of rawQuestions) {
      expect(JSON.stringify(q), `${q.id} meta-note leak`).not.toMatch(/Supplementary revision:|outside the assigned (?:CA2 )?pages|detail is supplementary for CA2/i);
    }

    // Excluded flawed/ambiguous source items must NOT appear in the student bank
    expect(rawQuestions.some((q) => /true regarding Prostatic cancer/i.test(q.text))).toBe(false);
    expect(rawQuestions.some((q) => /androgen receptor blocker is listed as needing corticosteroids/i.test(q.text))).toBe(false);
    expect(rawQuestions.some((q) => q.text === 'The male urethra emerges from which part of the prostate?')).toBe(false);

    // Existing clean prostate fluid wording preserved (not overwritten with 'alkaline')
    expect(findQuestionById('MUG3-CH203-PHYS-0117')?.question.options?.[0]).toMatch(/slightly acidic/i);

    // Key new, merged, restored, relocated & Pass 2-fixed items verified
    expect(findQuestionById('MUG3-CH202-HIST-9148')?.question.options?.[1]).toBe('23 dyad chromosomes');
    expect(findQuestionById('MUG3-CH202-HIST-9126')?.question.options?.[4]).toBe('Corpora amylacea');
    expect(findQuestionById('MUG3-CH301-HIST-9172')).toBeNull();
    expect(findQuestionById('MUG3-CH301-ANAT-9003')?.chapter.id).toBe(301);
    expect(findQuestionById('MUG3-CH202-HIST-9151')?.chapter.id).toBe(202);
    expect(findQuestionById('MUG3-CH208-PARA-9210')?.chapter.id).toBe(208);
    expect(findQuestionById('MUG3-CH207-MICR-9266')?.chapter.id).toBe(207);
    expect(findQuestionById('MUG3-CH301-PARA-9001')?.chapter.id).toBe(301);
    expect(findQuestionById('MUG3-CH301-PHAR-9423')?.chapter.id).toBe(301);
    expect(findQuestionById('MUG3-CH301-MICR-9006')?.chapter.id).toBe(301);
    expect(findQuestionById('MUG3-CH301-PATH-9384')?.chapter.id).toBe(301);
    expect(findQuestionById('MUG3-CH206-PHAR-9404')?.chapter.id).toBe(206);
    expect(findQuestionById('MUG3-CH301-PATH-9382')?.question.explanation).toMatch(/breast carcinoma/i);
    expect(rawQuestions.find((q) => q.id === 'MUG3-CH301-ANAT-9001')?.sources?.[0]).toContain('Past exam (unlabeled banner)');
    expect(findQuestionById('MUG3-CH203-PHYS-0036')?.chapter.id).toBe(201);
    expect(findQuestionById('MUG3-CH205-PATH-0046')?.chapter.id).toBe(205);
    expect(findQuestionById('MUG3-CH203-PHYS-9182')?.question.options?.[1]).toBe('Progesterone');
    expect(findQuestionById('MUG3-CH203-PHYS-9182')?.question.options?.[2]).toBe('Luteinizing hormone');
    expect(findQuestionById('MUG3-CH201-ANAT-9078')?.question.options?.[1]).toBe('Clitoris');
  });

  it('allows question retrieval by ID across the entire bank', () => {
    const sample = rawQuestions.slice(0, 10);
    for (const q of sample) {
      const found = findQuestionById(q.id);
      expect(found).toBeTruthy();
      expect(found!.question.id).toBe(q.id);
    }
  });
});
