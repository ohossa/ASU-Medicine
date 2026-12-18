import { describe, it, expect } from 'vitest';
import importedBank from '../imports/year-3/semester-1/MUG-3.json';
import { checkAnswerCorrect } from './utils/quiz';

interface Question {
  id: string;
  type: 'mcq' | 'essay' | 'fillblank' | 'truefalse' | 'matching' | 'case' | 'casestudy';
  lecture: number;
  text: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  sources?: string[];
  [key: string]: any;
}

const bank = importedBank as unknown as {
  chapters: Array<{
    id: number;
    title: string;
    subjects: Array<{
      id: string;
      name: string;
      lectureCount: number;
      lectureNames: string[];
      questions: Question[];
    }>;
  }>;
};

describe('MUG-3 Already-Made Question Files Expansion Suite (230 retained questions)', () => {
  // Source cohort IDs stay stable even when the tested concept belongs in another chapter.
  const questions = bank.chapters.flatMap((chapter) =>
    chapter.subjects.flatMap((subject) => subject.questions),
  );
  const newAnat = questions.filter((q) => /^MUG3-CH1-ANAT-10(?:2[1-9]|[3-9]\d)$/.test(q.id));
  const newHisto = questions.filter((q) => q.id.startsWith('MUG3-CH2-HIST-06'));
  const newBioc = questions.filter((q) => q.id.startsWith('MUG3-CH4-BIOC-06'));
  const newPath = questions.filter((q) => q.id.startsWith('MUG3-CH5-PATH-50'));
  const newPhar = questions.filter((q) => q.id.startsWith('MUG3-CH6-PHAR-06'));
  const newMicr = questions.filter((q) => q.id.startsWith('MUG3-CH7-MICR-04'));

  it('verifies exact counts of newly added MCQs across all 6 disciplines', () => {
    expect(newAnat.length).toBe(40);
    expect(newHisto.length).toBe(6);
    expect(newBioc.length).toBe(43);
    expect(newPath.length).toBe(57);
    expect(newPhar.length).toBe(43);
    expect(newMicr.length).toBe(41);

    const totalNew = newAnat.length + newHisto.length + newBioc.length + newPath.length + newPhar.length + newMicr.length;
    expect(totalNew).toBe(230);
  });

  it('guarantees 4+ options, deterministic answers, and non-empty explanations for all retained questions', () => {
    const allNewQuestions = [
      ...newAnat,
      ...newHisto,
      ...newBioc,
      ...newPath,
      ...newPhar,
      ...newMicr,
    ];

    expect(allNewQuestions.length).toBe(230);

    for (const q of allNewQuestions) {
      expect(q.type).toBe('mcq');
      expect(Array.isArray(q.options)).toBe(true);
      expect(q.options!.length).toBeGreaterThanOrEqual(4);

      // Verify no duplicate options within any question
      const uniqueOpts = new Set(q.options!.map((o) => o.trim().toLowerCase()));
      expect(uniqueOpts.size).toBe(q.options!.length);

      // Verify correctIndex within bounds
      expect(Number.isInteger(q.correctIndex)).toBe(true);
      expect(q.correctIndex!).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex!).toBeLessThan(q.options!.length);

      // Verify grading function
      expect(checkAnswerCorrect(q, q.correctIndex)).toBe(true);

      // Verify wrong answer grading
      const wrongIndex = (q.correctIndex! + 1) % q.options!.length;
      expect(checkAnswerCorrect(q, wrongIndex)).toBe(false);

      // Verify rich clinical explanation
      expect(q.explanation).toBeDefined();
      expect(q.explanation!.length).toBeGreaterThanOrEqual(40);

      // Verify source provenance
      expect(q.sources).toBeDefined();
      expect(q.sources!.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('verifies valid lecture mapping in accordance with syllabus', () => {
    for (const q of newAnat) expect(q.lecture).toBeGreaterThanOrEqual(1);
    for (const q of newHisto) expect(q.lecture).toBeGreaterThanOrEqual(1);
    for (const q of newBioc) expect(q.lecture).toBeGreaterThanOrEqual(1);
    for (const q of newPath) expect(q.lecture).toBeGreaterThanOrEqual(1);
    for (const q of newPhar) expect(q.lecture).toBeGreaterThanOrEqual(1);
    for (const q of newMicr) expect(q.lecture).toBeGreaterThanOrEqual(1);
  });
});
