import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it, expect } from 'vitest';
import {
  ensureModuleDataLoaded,
  isModuleDataLoaded,
  isModuleActive,
  getModuleQuestionCounts,
  getChaptersForModuleAndMode,
  findQuestionById,
  getLearningQuestionVersions,
  getModuleAcademicYear,
  bankManifest,
} from './data';

const bankBytes = readFileSync('src/imports/year-3/semester-1/MUG-3.json');
const rawChapters = (JSON.parse(bankBytes.toString('utf8')) as {
  chapters: Array<{
    id: number;
    subjects: Array<{ questions: Array<{ type: string }> }>;
  }>;
}).chapters;
const chapterCounts = new Map(rawChapters.map(({ id, subjects }) =>
  [id, subjects.reduce((count, subject) => count + subject.questions.length, 0)],
));
const rawQuestions = rawChapters.flatMap((chapter) =>
  chapter.subjects.flatMap((subject) => subject.questions),
);
const totalCount = rawQuestions.length;
const essayCount = rawQuestions.filter((question) => ['essay', 'case', 'casestudy'].includes(question.type)).length;
const mcqCount = totalCount - essayCount;

describe('Challenger 2 — Adversarial Loader & Boundary Tests for MUG-3', () => {
  it('verifies bankManifest.json matches MUG-3 specifications prior to load', () => {
    const manifestEntry = bankManifest['MUG-3'];
    expect(manifestEntry).toBeDefined();
    expect(manifestEntry.year).toBe(3);
    expect(manifestEntry.semester).toBe(1);
    expect(manifestEntry.totalCount).toBe(totalCount);
    expect(manifestEntry.mcqCount).toBe(mcqCount);
    expect(manifestEntry.essayCount).toBe(essayCount);
    expect(manifestEntry.paths).toEqual(['../imports/year-3/semester-1/MUG-3.json']);
    expect(manifestEntry.revision).toBe(createHash('sha256').update(bankBytes).digest('hex'));
    expect(manifestEntry.bytes).toBe(bankBytes.length);
  });

  it('reports module question counts from manifest when not yet in memory', () => {
    const counts = getModuleQuestionCounts('MUG-3');
    expect(counts.totalCount).toBe(totalCount);
    expect(counts.mcqCount).toBe(mcqCount);
    expect(counts.essayCount).toBe(essayCount);
  });

  it('resolves correct academic year for MUG-3', () => {
    expect(getModuleAcademicYear('MUG-3')).toBe(3);
    expect(getModuleAcademicYear('mug-3')).toBe(3);
  });

  it('loads MUG-3 data successfully into memory without error', async () => {
    await ensureModuleDataLoaded('MUG-3');
    expect(isModuleDataLoaded('MUG-3')).toBe(true);
    expect(isModuleActive('MUG-3')).toBe(true);
  });

  it('reports exact question counts in memory matching manifest', () => {
    const counts = getModuleQuestionCounts('MUG-3');
    expect(counts.totalCount).toBe(totalCount);
    expect(counts.mcqCount).toBe(mcqCount);
    expect(counts.essayCount).toBe(essayCount);
  });

  it('loads mixed mode chapters with exact chapter counts, schema integrity, and zero truncation', () => {
    const chapters = getChaptersForModuleAndMode('MUG-3', 'mixed');
    
    const totalLoaded = chapters.reduce(
      (sum, c) => sum + c.subjects.reduce((s, sub) => s + sub.questions.length, 0),
      0
    );
    expect(totalLoaded).toBe(totalCount);

    expect(chapters.map(({ id }) => id).sort((a, b) => a - b)).toEqual(
      [...chapterCounts.entries()].filter(([, count]) => count > 0).map(([id]) => id).sort((a, b) => a - b),
    );

    for (const chapter of chapters.filter(ch => ch.id >= 101 && ch.id <= 208)) {
      expect(chapter.examPeriod, chapter.title).toBe(chapter.id < 200 ? 'ca-1' : 'ca-2');
    }

    // Verify Chapter 301
    const ch301 = chapters.find((c) => c.id === 301);
    expect(ch301).toBeDefined();
    expect(ch301!.title).toBe('Past Final Papers & Essays');
    expect(ch301!.bankSection).toBe('past-exams');

    const c301Count = ch301!.subjects.reduce((s, sub) => s + sub.questions.length, 0);
    expect(c301Count).toBe(chapterCounts.get(301));

    // Verify Practice chapters with verified content
    const ch1 = chapters.find((c) => c.id === 1);
    expect(ch1).toBeDefined();
    expect(ch1!.subjects[0].questions.length).toBe(chapterCounts.get(1));

    const ch2 = chapters.find((c) => c.id === 2);
    expect(ch2).toBeDefined();
    expect(ch2!.subjects[0].questions.length).toBe(chapterCounts.get(2));

    const ch3 = chapters.find((c) => c.id === 3);
    expect(ch3).toBeDefined();
    expect(ch3!.subjects[0].questions.length).toBe(chapterCounts.get(3));
  });

  it('loads MCQ mode with exact question counts', () => {
    const chapters = getChaptersForModuleAndMode('MUG-3', 'mcq');
    const totalMcq = chapters.reduce(
      (sum, c) => sum + c.subjects.reduce((s, sub) => s + sub.questions.length, 0),
      0
    );
    expect(totalMcq).toBe(mcqCount);

    for (const c of chapters) {
      for (const s of c.subjects) {
        for (const q of s.questions) {
          expect(['essay', 'case', 'casestudy']).not.toContain(q.type);
        }
      }
    }
  });

  it('loads Essay mode with exact question counts', () => {
    const chapters = getChaptersForModuleAndMode('MUG-3', 'essay');
    const totalEssay = chapters.reduce(
      (sum, c) => sum + c.subjects.reduce((s, sub) => s + sub.questions.length, 0),
      0
    );
    expect(totalEssay).toBe(essayCount);

    for (const c of chapters) {
      for (const s of c.subjects) {
        for (const q of s.questions) {
          expect(['essay', 'case', 'casestudy']).toContain(q.type);
        }
      }
    }
  });

  it('correctly retrieves verified questions via findQuestionById with chapter and subject bindings', () => {
    const q1 = findQuestionById('MUG3-CH1-ANAT-0002');
    expect(q1).toBeDefined();
    expect(q1!.chapter.id).toBe(1);
    expect(q1!.subjectName).toBe('Anatomy & Embryology');

    const q2 = findQuestionById('MUG3-CH2-HIST-0001');
    expect(q2).toBeDefined();
    expect(q2!.chapter.id).toBe(2);
    expect(q2!.subjectName).toBe('Histology');

    const q3 = findQuestionById('MUG3-CH301-ANAT-0014');
    expect(q3).toBeDefined();
    expect(q3!.chapter.id).toBe(301);

    // Non-existent ID returns null
    expect(findQuestionById('NON_EXISTENT_ID_9999')).toBeNull();
  });

  it('resolves learning question versions for Chapter 1 and Chapter 301 without failure', async () => {
    const ch1Versions = await getLearningQuestionVersions('MUG-3', 1);
    expect(ch1Versions).toBeInstanceOf(Map);
    expect(ch1Versions.size).toBe(chapterCounts.get(1));
    expect(ch1Versions.has('MUG3-CH1-ANAT-0002')).toBe(true);

    const ch301Versions = await getLearningQuestionVersions('MUG-3', 301);
    expect(ch301Versions).toBeInstanceOf(Map);
    expect(ch301Versions.size).toBe(chapterCounts.get(301));
    expect(ch301Versions.has('MUG3-CH301-ANAT-0014')).toBe(true);
  });
});
