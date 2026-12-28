import { describe, expect, it } from 'vitest';
import { mergeBatch, type QuestionBankFile } from '../../data-format-v2/scripts/import-batch';
import { validateModuleFile } from '../../data-format-v2/scripts/validate-banks';
import { hasLecture, lectureName, syllabusNumber } from '../../shared/lecture';
import { ensureModuleDataLoaded, getChaptersForModuleAndMode } from './data';
import { practiceTopics, resumeCustomPractice, selectedPractice } from './learning/customPractice';
import { studyTopics } from './learning/topics';
import { buildSearchEntries, studyUrl } from './search/engine';
import { resolveStudyLink } from './utils/studyLinks';

describe('legacy topic numbers', () => {
  it.each(['MCNS-2', 'P3-2', 'R-3'])('keeps every %s question in exactly one named study and practice topic', async code => {
    await ensureModuleDataLoaded(code);
    const chapters = getChaptersForModuleAndMode(code, 'mixed');
    expect(chapters.length).toBeGreaterThan(0);
    for (const chapter of chapters) {
      const all = chapter.subjects.flatMap(s => s.questions).map(q => q.id).sort();
      const practice = practiceTopics(chapter, code);
      const study = chapter.subjects.flatMap(s => studyTopics(s).flatMap(t => t.questions));
      expect(practice.every(t => t.lectureNum !== undefined)).toBe(true);
      expect(practice.flatMap(t => t.questions.map(q => q.id)).sort()).toEqual(all);
      expect(study.map(q => q.id).sort()).toEqual(all);
      for (const subject of chapter.subjects) {
        expect(subject.lectureNames).toHaveLength(subject.lectureCount);
        for (const q of subject.questions) expect(lectureName(subject, q.lecture)).toBeTruthy();
      }
    }
  });

  it('preserves the histology essay group in search results, links and the syllabus', async () => {
    await ensureModuleDataLoaded('MCNS-2');
    const chapters = getChaptersForModuleAndMode('MCNS-2', 'mixed');
    const essays = chapters.flatMap(c => practiceTopics(c, 'MCNS-2')).filter(t => t.lectureNum === 0);
    expect(essays.flatMap(t => t.questions)).toHaveLength(161);
    const chapter = chapters.find(c => c.id === 1)!;
    const entries = buildSearchEntries([{ moduleCode: 'MCNS-2', year: 2, semester: 2, moduleName: 'CNS', chapters: [chapter] }]);
    const essay = entries.find(e => e.lectureNum === 0)!;
    const params = new URL(studyUrl(essay), 'https://example.test').searchParams;
    expect(params.get('lecture')).toBe('0');
    params.delete('question');
    const linked = resolveStudyLink(chapters, params)!;
    expect(linked.subject?.name).toContain('Histology essays');
    expect(linked.questions).toHaveLength(44);
    expect(syllabusNumber({lectureCount: 2}, 0)).toBe(0);
    expect(syllabusNumber({lectureCount: 1}, 20)).toBe(1);
  });

  it('resumes an old ungrouped session with its exact saved order', async () => {
    await ensureModuleDataLoaded('MCNS-2');
    const chapter = getChaptersForModuleAndMode('MCNS-2', 'mixed').find(c => c.id === 2)!;
    const old = { ...chapter, subjects: chapter.subjects.map(s => ({ ...s, lectureNumbers: undefined, lectureNames: undefined })) };
    const ids = old.subjects.flatMap(s => s.questions.map(q => String(q.id)));
    const legacy = selectedPractice(old, practiceTopics(old, 'MCNS-2'), new Set(ids));
    const saved = { subjectName: legacy.subject.sessionKey!, questionIds: ids.reverse() };
    expect(resumeCustomPractice(chapter, saved, 'MCNS-2')?.questions.map(q => String(q.id))).toEqual(saved.questionIds);
  });

  const fixture = (): QuestionBankFile => ({
    schemaVersion: 1,
    meta: {moduleCode:'TEST-1', moduleName:'Test', year:1, semester:1, creditPoints:1, totalMarks:1, keywords:[]},
    chapters: [{id:1, title:'Test', subtitle:'', emoji:'', page:1, lectureRange:'', subjects:[{
      id:'anatomy', name:'Anatomy', iconName:'Bone', lectures:'', lectureCount:2,
      lectureNames:['First topic','Essay practice'], lectureNumbers:[10,0], questions:[]
    }]}],
  });
  const question = {chapterId:1, subject:'anatomy', text:'What is two plus two?', options:['Three','Four'],
    correctAnswer:'B', explanation:'Adding two pairs gives four items.'};

  it('imports by exact source label, refuses gaps and validates map integrity', () => {
    const bank = fixture();
    const subject = bank.chapters[0].subjects[0];
    const result = mergeBatch({questions:[{...question, topic:'Essay practice'}]}, bank, '', '');
    expect(result.errors).toEqual([]);
    expect(subject.questions[0].lecture).toBe(0);
    expect(hasLecture(subject, 10)).toBe(true);
    expect(hasLecture({lectureCount:2}, 0)).toBe(false);
    for (const lecture of [1,2,11]) {
      expect(mergeBatch({questions:[{...question, lecture}]}, fixture(), '', '').needsReview).toHaveLength(1);
    }
    subject.lectureNumbers = [10,10];
    expect(validateModuleFile(bank).join(' ')).toMatch(/lectureNumbers/);
    delete subject.lectureNumbers;
    expect(validateModuleFile(bank).join(' ')).toMatch(/not a declared topic/);
  });
});
