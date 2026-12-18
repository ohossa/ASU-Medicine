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
    expect(rawQuestions.length).toBe(2567);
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

    expect(practiceCount).toBe(1839);
    expect(pastCount).toBe(728);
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

  it('allows question retrieval by ID across the entire bank', () => {
    const sample = rawQuestions.slice(0, 10);
    for (const q of sample) {
      const found = findQuestionById(q.id);
      expect(found).toBeTruthy();
      expect(found!.question.id).toBe(q.id);
    }
  });
});
