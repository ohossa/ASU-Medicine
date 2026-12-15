import { describe, expect, it } from 'vitest';
import { urogenitalExplanation } from './urogenitalExplanation';

describe('MUG-3 student explanations', () => {
  it('keeps the item-specific mechanism and strips answer labels, markup and references', () => {
    const explanation = '**Correct Answer: High anion gap metabolic acidosis**\n\n'
      + '**Physiological & Regulatory Rationale:**\n'
      + 'In advanced kidney failure, retained **sulfate and phosphate** increase the anion gap.\n\n'
      + '**Curriculum Reference & Citation:**\nAin Shams University Urogenital Module Textbook.';
    expect(urogenitalExplanation(explanation)).toBe(
      'In advanced kidney failure, retained sulfate and phosphate increase the anion gap.',
    );
  });

  it('omits unsupported boilerplate and rubric fragments', () => {
    expect(urogenitalExplanation(
      '**Physiological Rationale:** This question tests essential concepts in renal physiology.',
    )).toBe('');
    expect(urogenitalExplanation(
      '**Faculty Model Answer & Scoring Rubric:**\nCarcinoma. **Core Educational Objective & Clinical Mechanism:** Review the related lecture.',
    )).toBe('');
  });

  it('retains existing plain clinical explanations exactly', () => {
    const explanation = 'Sevelamer binds phosphate in the intestine and reduces its absorption.';
    expect(urogenitalExplanation(explanation)).toBe(explanation);
  });

  it('keeps plain feedback above an unformatted reference footer', () => {
    expect(urogenitalExplanation(
      'Sevelamer binds phosphate in the intestine and reduces its absorption.\nReference: https://example.com',
    )).toBe('Sevelamer binds phosphate in the intestine and reduces its absorption.');
  });
});
