import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { studentFeedback } from './studentFeedback';

const question = {
  id: 'IAE-1-SRC-0379',
  text: 'The major part of the pelvic floor is formed by:',
  options: ['Obturator internus', 'Piriformis', 'Levator ani', 'Coccygeus'],
  correctIndex: 2,
  explanation: 'The correct answer is Levator ani. The remaining options do not fit the same anatomical relationship or classification.',
};

describe('student feedback', () => {
  it('explains the pelvic floor distinction for both versions of the placeholder', () => {
    const template = '**Correct Answer: Levator ani** **Anatomical & Functional Rationale:** According to Ain Shams University faculty curriculum standards for pelvic muscles, **Levator ani** is the verified finding for this assessment. **Curriculum Reference & Citation:** Textbook.';
    for (const explanation of [question.explanation, template]) {
      const source = Object.freeze({ ...question, explanation, keyConcept: question.explanation.slice(0, -1) });
      const feedback = studentFeedback(source);
      expect(feedback.explanation).toMatch(/Levator ani.*coccygeus.*pelvic walls/);
      expect(feedback.keyConcept).toBe('');
      expect(source.explanation).toBe(explanation);
    }
  });

  it('respects corrected explanations, stems and keys', () => {
    const explanation = 'An owner correction.';
    expect(studentFeedback({ ...question, explanation }).explanation).toBe(explanation);
    expect(studentFeedback({ ...question, correctIndex: 1 }).explanation).toBe('');
    expect(studentFeedback({ ...question, text: 'A different question.' }).explanation).toBe('');
  });

  it('keeps meaningful text, ordinary terminology and uncertainty', () => {
    for (const explanation of [
      'Capacitation takes place in the female reproductive tract.',
      'Fever is evidence of inflammation. A reference range depends on age.',
      'The source answer key did not provide a single confirmed option for this question.',
    ]) expect(studentFeedback({ ...question, explanation }).explanation).toBe(explanation);
  });

  it('removes answer labels, Markdown and reference footers without dropping short reasons', () => {
    const explanation = '**Correct Answer: Test**\n**Anatomical Rationale:**\nThe **valve** prevents backflow.\n**Distractor Analysis:** More.\n**Curriculum Reference & Citation:** Book.';
    expect(studentFeedback({ ...question, explanation }).explanation).toBe('The valve prevents backflow.');
    expect(studentFeedback({ ...question, explanation: 'The valve prevents backflow.\nEvidence: book' }).explanation).toBe('The valve prevents backflow.');
  });

  it('preserves useful teaching prose even when an answer label or heading precedes it', () => {
    const reason = 'The lateral pelvic wall is lined by obturator internus.';
    const labeled = 'The correct answer is C: Levator ani. ' + reason;
    expect(studentFeedback({ ...question, explanation: labeled }).explanation).toBe(reason);
    const longer = (reason + ' ').repeat(8).trim();
    expect(studentFeedback({ ...question, explanation: '**Anatomical Rationale:** ' + longer }).explanation).toBe(longer);
    expect(studentFeedback({ ...question, explanation: 'Levator ani supports pelvic organs.' }).explanation).toBe('Levator ani supports pelvic organs.');
  });

  it('hides citation-only and boilerplate sections while preserving source data', () => {
    const explanation = 'The correct answer is C: Levator ani. Verified from Ain Shams Physiology Dept Key.';
    const keyConcept = 'Ain Shams Locomotor Module: Muscles core competencies.';
    expect(studentFeedback({ ...question, id: 'other', explanation, keyConcept })).toEqual({ explanation: '', keyConcept: '' });
  });
});

it('hides generic exam directions but retains an actual marking distinction', () => {
  for (const explanation of [
    'Exam rubric (2 marks) — compare your response against the reference answer above.',
    'Part A. Example — compare your reasoning against the structured reference answer.',
    'High-yield anatomy recall (Lecture 01). Compare every structural, mechanistic, or clinical point against the reference answer above.',
    'Past Exam 2019 — High-yield anatomy recall (Revision). Compare every structural, mechanistic, or clinical point against the reference answer above.',
    'Integrated case (Example) with 4 structured sub-questions.',
  ]) {
    expect(studentFeedback({ ...question, modelAnswer: 'Example', explanation }).explanation).toBe('');
  }
  const reason = 'Award one mark for each distinct structure.';
  expect(studentFeedback({ ...question, modelAnswer: 'Example', explanation: reason }).explanation).toBe(reason);
});

it('preserves the historical caveats and leaves later corrections alone', () => {
  const bank = JSON.parse(readFileSync('src/imports/year-3/semester-1/MUG-3.json', 'utf8'));
  const questions = bank.chapters.flatMap((c: { subjects: { questions: typeof question[] }[] }) =>
    c.subjects.flatMap(s => s.questions));
  for (const [suffix, caveat] of [['PHAR-9425', 'not specific to estrogen'], ['PARA-9002', 'not been established']]) {
    const q = questions.find((item: typeof question) => item.id === 'MUG3-CH301-' + suffix);
    expect(studentFeedback(q).explanation).toContain(caveat);
    const explanation = 'An updated explanation.';
    expect(studentFeedback({ ...q, explanation }).explanation).toBe(explanation);
  }
});
