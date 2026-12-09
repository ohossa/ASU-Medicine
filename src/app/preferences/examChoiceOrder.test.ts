import { describe, expect, it } from 'vitest';
import type { Question } from '../types';
import { checkAnswerCorrect } from '../utils/quiz';
import { examChoiceOrder } from './examChoiceOrder';

const question: Question = {
  id: 'MUG3-CH201-ANAT-9022', text: 'Which pair forms the lumbosacral trunk?',
  lecture: 7, subjectColor: 'anatomy', type: 'mcq', correctIndex: 2,
  options: ['L2 and L3', 'L3 and L4', 'L4 and L5', 'L5 and S1'],
  explanation: 'The trunk carries the lower part of L4 and all of L5.',
};

describe('Urogenital assessment answer choices', () => {
  it('restores the same display order with a saved seed and grades canonical indices', () => {
    const order = examChoiceOrder(question, 4242);
    expect(order).toEqual(examChoiceOrder(question, 4242));
    expect([...order].sort()).toEqual([0, 1, 2, 3]);
    const displayIndex = order.indexOf(question.correctIndex!);
    expect(checkAnswerCorrect(question, order[displayIndex])).toBe(true);
    expect(checkAnswerCorrect(question, order[(displayIndex + 1) % order.length])).toBe(false);
    expect(question.options).toEqual(['L2 and L3', 'L3 and L4', 'L4 and L5', 'L5 and S1']);
    expect(new Set([1, 2, 3, 4, 5].map(seed => examChoiceOrder(question, seed).join(','))).size).toBeGreaterThan(1);
  });

  it('preserves legacy attempts and position-dependent options', () => {
    expect(examChoiceOrder(question)).toEqual([0, 1, 2, 3]);
    expect(examChoiceOrder({ ...question, options: ['A stem', 'Another stem', 'Both A and B', 'None of the above'] }, 42))
      .toEqual([0, 1, 2, 3]);
    expect(examChoiceOrder({ ...question, id: 'OTHER-1' }, 42)).toEqual([0, 1, 2, 3]);
  });
});
