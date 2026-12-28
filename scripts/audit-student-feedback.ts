// Node 24: node scripts/audit-student-feedback.ts > "/private/path/Existing explanation review.json"
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { studentFeedback } from '../src/app/utils/studentFeedback.ts';

const banks = globSync('src/imports/year-*/semester-*/*.json').sort();
const review = [];
let inspected = 0;
let populated = 0;
let changed = 0;
let empty = 0;
let missingBoth = 0;
const leakedTemplate = /\*\*|https?:\/\/|Ain Shams|curriculum reference|verified finding|faculty curriculum|reference answer above|structured reference answer|structured sub-questions|\b(?:textbook|references?:|citations?:|evidence:|sources?:)/i;

for (const path of banks) {
  const bank = JSON.parse(readFileSync(path, 'utf8'));
  const before = inspected;
  for (const chapter of bank.chapters ?? []) for (const subject of chapter.subjects ?? []) {
    for (const parent of subject.questions ?? []) {
      for (const question of [parent, ...parent.subQuestions ?? []]) {
        const { explanation, keyConcept } = studentFeedback(question);
        inspected++;
        if (explanation !== question.explanation) changed++;
        if (!explanation) empty++;
        if (!explanation && !keyConcept) missingBoth++;
        let reason;
        if (leakedTemplate.test(explanation) || leakedTemplate.test(keyConcept)) reason = 'possible visible citation or formatting';
        else if (!question.explanation?.trim()) reason = 'missing explanation';
        else if (!explanation) reason = 'no separate reason after removing answer echoes, citations or templates';
        else if (/no single answer was confirmed|recorded answer needs review|source inconsistency|pharmacologically debatable/i.test(explanation)) reason = 'answer uncertainty in existing feedback';
        else if (/^(?:The reasoning connects |A complete response must include the distinct points|The remaining options \(.+ all correctly describe this topic|Judging this statement true or false requires )/.test(explanation)) reason = 'possible generic template';
        if (!reason) continue;
        assert(parent.id != null && question.id != null && bank.meta.moduleCode);
        review.push({ module: bank.meta.moduleCode, id: parent.id, childId: question === parent ? undefined : question.id, reason });
      }
    }
  }
  if (inspected > before) populated++;
}
assert(inspected > 0, 'Run from the portal repository root');
assert.equal(new Set(review.map(r => JSON.stringify([r.module, r.id, r.childId]))).size, review.length);
const summary = { banks: banks.length, populated, inspected, changed, empty, missingBoth, flagged: review.length };
if (process.argv.includes('--check')) {
  console.log(summary);
  assert.deepEqual(review.filter(row => row.reason === 'possible visible citation or formatting'), [],
    'Student feedback contains visible citation or template markers. Run the private feedback audit for IDs.');
} else {
  console.log(JSON.stringify({ summary, review }, null, 2));
}
