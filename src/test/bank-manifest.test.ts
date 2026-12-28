import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { validateModuleFile } from '../../data-format-v2/scripts/validate-banks';

it('matches every runtime bank to its saved bytes, destination and total', () => {
  const files = globSync('src/imports/year-*/semester-*/*.json');
  const manifest = JSON.parse(readFileSync('src/app/generated/bankManifest.json', 'utf8'));
  expect(files.length).toBeGreaterThan(0);
  expect(Object.keys(manifest)).toHaveLength(files.length);
  for (const file of files) {
    const bytes = readFileSync(file);
    const bank = JSON.parse(bytes.toString('utf8'));
    const { year, semester, moduleCode } = bank.meta;
    expect(validateModuleFile(bank), file).toEqual([]);
    const totalCount = bank.chapters.flatMap((chapter: {subjects: {questions: unknown[]}[]}) =>
      chapter.subjects.flatMap(subject => subject.questions)).length;
    expect(manifest[moduleCode], file).toMatchObject({
      year, semester, totalCount, bytes: bytes.length,
      revision: createHash('sha256').update(bytes).digest('hex'),
      paths: ['../' + file.slice('src/'.length)],
    });
  }
});
