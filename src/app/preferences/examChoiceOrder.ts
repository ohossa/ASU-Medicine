import type { Question } from '../types';
import { shuffledCopy } from './shuffle';

const positionDependent = /\b(?:all|none)\s+(?:of\s+)?(?:the\s+)?(?:above|below|listed)\b|\b(?:both|neither|either|options?|choices?)\s+\(?[a-e]\)?\b|\b[a-e]\s*(?:and|or|&)\s*[a-e]\b/i;

// Return canonical indices so grading, history and saved answers keep their original meaning.
export function examChoiceOrder(question: Question, seed?: number): number[] {
  const options = question.options ?? [];
  const indices = options.map((_, index) => index);
  if (seed === undefined || question.type !== 'mcq' || !String(question.id).startsWith('MUG3-')
      || positionDependent.test(question.text) || options.some(option => positionDependent.test(option))) {
    return indices;
  }
  let state = seed >>> 0;
  for (const character of String(question.id)) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return shuffledCopy(indices, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  });
}
