import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { importBatch, replaceBank } from '../../data-format-v2/scripts/import-batch';
import { buildSystemPrompt, validateExtractedText } from '../../data-format-v2/scripts/intake-agent';
import { importReady } from '../../data-format-v2/scripts/import-ready';
import { incomingQuestionIssues } from '../../data-format-v2/scripts/question-quality';

const question = {
  chapterId: 1, subject: 'anatomy', type: 'mcq', text: 'What is two plus two?',
  options: ['Three', 'Four'], correctAnswer: 'B', explanation: 'Adding two pairs gives four items.',
};
const legacy = { type: 'mcq', text: 'Legacy ★', options: ['A', 'B'], correctIndex: 0, lecture: 1, explanation: '' };
const original = JSON.stringify({
  schemaVersion: 1, meta: { moduleCode: 'TEST-1', moduleName: 'Test', year: 1, semester: 1, creditPoints: 1, totalMarks: 20, keywords: [] },
  chapters: [{ id: 1, title: 'Test', subjects: [{ id: 'anatomy', name: 'Anatomy', lectureCount: 1,
    questions: [{ ...legacy, id: 'old1' }, { ...legacy, id: 'old2' }] }] }],
});

describe('new intake only', () => {
  it('requires complete source text and a source-grounded draft', () => {
    expect(() => validateExtractedText(' ')).toThrow(/no text/i);
    expect(() => validateExtractedText('x'.repeat(180000))).not.toThrow();
    expect(() => validateExtractedText('x'.repeat(180001))).toThrow(/Nothing sent/);
    const prompt = buildSystemPrompt('TEST-1', []);
    expect(prompt).toContain('Never infer or invent');
    expect(prompt).toContain('needsReview');
    expect(prompt).not.toMatch(/write one if missing|option text/i);
  });

  it('holds missing child keys, unsupported child types and mismatched variants', () => {
    const issues = incomingQuestionIssues({ type: 'case', explanation: question.explanation, subQuestions: [
      { ...question, correctAnswer: undefined }, { ...question, type: 'unknown' },
      { type: 'fillblank', blanks: ['Four'], acceptedAnswers: [], explanation: question.explanation },
    ] });
    expect(issues.join(' ')).toMatch(/Child 1: .*bounds.*Child 2: .*type.*Child 3: .*acceptedAnswers/);
  });

  it.each([
    ['', /missing/i], ['Four.', /echo/i], ['The correct answer is Four.', /echo|template/i],
    ['Option B is correct.', /echo/i], ['Pending.', /placeholder/i],
    ['Review the related lecture material for the rationale.', /placeholder/i],
    ['This question tests a core principle.', /template/i],
    ['Exam rubric (2 marks) — compare your response against the reference answer above.', /template/i],
    ['**Faculty Model Answer & Scoring Rubric:** Four', /template/i],
    ['Read this. Reference: Book 1', /citation/i], ['According to Guyton, this follows.', /citation/i],
    ['See the textbook, p. 23.', /citation/i], ['My reason. [12]', /citation/i],
    ['B) Four.', /echo/i], ['The correct option is B.', /echo/i], ['The answer is B: Four.', /echo/i],
    ['This is a placeholder explanation.', /placeholder/i], ['No explanation provided.', /placeholder/i],
    ['This follows the official lecture slides.', /citation/i], ['Source: https://example.com', /citation/i], ['Evidence: a review', /citation/i],
  ] as const)('holds "%s" in both student fields', (text, reason) => {
    for (const field of ['explanation', 'keyConcept']) {
      const issues = incomingQuestionIssues({ ...question, [field]: text });
      expect(issues.join(' ')).toContain(field);
      expect(issues.join(' ')).toMatch(reason);
    }
  });

  it('keeps internal evidence separate and permits ordinary clinical terms', () => {
    const item = { ...question, explanation: 'There is no evidence of bleeding.', source: 'Reference: example' };
    expect(incomingQuestionIssues(item)).toEqual([]);
    expect(incomingQuestionIssues({ ...item, type: 'essay', modelAnswer: item.explanation }).join(' ')).toMatch(/echo/i);
  });
});

describe.each(['batch', 'ready'])('%s importer', mode => {
  let root: string, target: string, ready: string, input: string;
  const run = () => mode === 'batch' ? importBatch([input, target]) : importReady([], root);
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'portal-import-'));
    ready = join(root, 'data-format-v2/question-intake/TEST-1/_ready');
    target = join(root, 'src/imports/TEST-1.json');
    input = join(ready, 'TEST-1_batch.json');
    await mkdir(ready, { recursive: true });
    await mkdir(join(root, 'src/imports'), { recursive: true });
    await writeFile(target, original);
  });
  afterEach(async () => { await rm(root, { recursive: true, force: true }); });

  it('rejects an entire mixed batch, including invalid duplicates and children', async () => {
    const batch = { moduleCode: 'TEST-1', questions: [
      question, { ...question, explanation: undefined }, { ...question, needsReview: true },
      { ...question, correctIndex: 0 }, { ...question, correctAnswer: 'Z' }, { ...question, correctAnswer: undefined },
      { ...question, type: 'case', subQuestions: [{ ...question, keyConcept: 'Source: page 10', needsReview: true }] },
    ] };
    await writeFile(input, JSON.stringify(batch));
    const failure = await run().then(() => '', e => String(e));
    for (const reason of [/missing/i, /needsReview/, /conflict/i, /bounds/i, /child.*keyConcept/i]) expect(failure).toMatch(reason);
    expect(await readFile(target, 'utf8')).toBe(original);
    expect(await readFile(input, 'utf8')).toBe(JSON.stringify(batch));
  });

  it('does not write a proposed bank that fails structural validation', async () => {
    await writeFile(input, JSON.stringify({ questions: [{ ...question, type: 'fillblank', blanks: ['Four'] }] }));
    await expect(run()).rejects.toThrow(/blank/i);
    expect(await readFile(target, 'utf8')).toBe(original);
  });

  it('rejects mistyped flags, conflicting alternative keys and conflicting case children', async () => {
    const typo = () => mode === 'batch' ? importBatch(['--dryrun', input, target]) : importReady(['--dryrun'], root);
    await writeFile(input, JSON.stringify({ questions: [question] }));
    await expect(typo()).rejects.toThrow(/Usage/);
    const conflict = { ...question, correctAnswer: 'A' };
    const caseWith = (child: typeof question) => ({ ...question, type: 'case', subQuestions: [child] });
    for (const questions of [[question, conflict], [caseWith(question), caseWith(conflict)]]) {
      await writeFile(input, JSON.stringify({ questions }));
      await expect(run()).rejects.toThrow(/Answer conflicts/);
      expect(await readFile(target, 'utf8')).toBe(original);
    }
  });

  it('preserves old duplicate IDs, reviewed keys and accepted variants', async () => {
    const fill = { ...question, type: 'fillblank', text: 'Two plus two is ___.', blanks: ['Four'], acceptedAnswers: [['4']] };
    await writeFile(input, JSON.stringify({ questions: [question, fill, { ...question, text: 'Legacy', options: ['A', 'B'], correctAnswer: 'A' }, { ...question, options: ['Four', 'Three'], correctAnswer: 'A' }] }));
    await run();
    const items = JSON.parse(await readFile(target, 'utf8')).chapters[0].subjects[0].questions;
    expect(items.slice(0, 2)).toEqual(JSON.parse(original).chapters[0].subjects[0].questions);
    expect(items).toHaveLength(4);
    expect(items[2]).toMatchObject({ correctIndex: 1, explanation: question.explanation, repetitionCount: 2 });
    expect(items[3].acceptedAnswers).toEqual([['4']]);
  });

  it('keeps a reviewed destination even when a different chapter matches the topic', async () => {
    const bank = JSON.parse(original);
    bank.chapters.push({ id: 301, title: 'Past exams', subjects: [{ id: 'anatomy', name: 'Anatomy',
      lectureCount: 1, lectureNames: ['Arithmetic'], questions: [] }] });
    await writeFile(target, JSON.stringify(bank));
    for (const item of [{ chapterId: 99 }, { lecture: 2 }]) {
      await writeFile(input, JSON.stringify({ questions: [{ ...question, topic: 'Arithmetic', ...item }] }));
      await expect(run()).rejects.toThrow(/chapter|lecture/i);
      expect(JSON.parse(await readFile(target, 'utf8'))).toEqual(bank);
    }
    await writeFile(input, JSON.stringify({ questions: [{ ...question, topic: 'Arithmetic', lecture: 1 }] }));
    await run();
    const { chapters } = JSON.parse(await readFile(target, 'utf8'));
    expect(chapters[0].subjects[0].questions.at(-1).id).toBe('TEST1-CH1-ANAT-0001');
    expect(chapters[1]).toEqual(bank.chapters[1]);
  });

  it('leaves an existing bank byte-identical for a duplicate-only intake', async () => {
    await writeFile(input, JSON.stringify({ questions: [{ ...question, text: 'Legacy', options: ['A', 'B'], correctAnswer: 'A' }] }));
    await run();
    expect(await readFile(target, 'utf8')).toBe(original);
  });

  if (mode === 'batch') it('holds the write if another edit changed the validated bank', async () => {
    const updated = original.replace('old1', 'owner-edit');
    await writeFile(target, updated);
    await expect(replaceBank(target, original, JSON.parse(original))).rejects.toThrow(/changed/);
    expect(await readFile(target, 'utf8')).toBe(updated);
    expect(await readdir(join(root, 'src/imports'))).toEqual(['TEST-1.json']);
  });

  it('reserves IDs of moved questions across all chapters and ignores nonnumeric suffixes', async () => {
    const bank = JSON.parse(original);
    bank.chapters.push({ id: 2, title: 'Elsewhere', subjects: [{ id: 'histology', name: 'Histology', questions: [
      { ...legacy, id: 'TEST1-CH1-ANAT-0042' }, { ...legacy, id: 'TEST1-CH1-ANAT-1e5' },
    ] }] });
    await writeFile(target, JSON.stringify(bank));
    await writeFile(input, JSON.stringify({ questions: [question, { ...question, text: 'Another sum?' }] }));
    await run();
    const chapters = JSON.parse(await readFile(target, 'utf8')).chapters;
    expect(chapters[1]).toEqual(bank.chapters[1]);
    expect(chapters[0].subjects[0].questions.slice(2).map((q: { id: string }) => q.id))
      .toEqual(['TEST1-CH1-ANAT-0043', 'TEST1-CH1-ANAT-0044']);
  });

  it('rejects four-digit ID overflow without committing earlier additions', async () => {
    const full = original.replace('old1', 'TEST1-CH1-ANAT-9998');
    await writeFile(target, full);
    await writeFile(input, JSON.stringify({ questions: [question, { ...question, text: 'Another sum?' }] }));
    await expect(run()).rejects.toThrow(/overflow.*10000/);
    expect(await readFile(target, 'utf8')).toBe(full);
  });

  if (mode === 'ready') it('selects just one queue file and rejects invalid selectors without falling back', async () => {
    const unrelated = join(ready, 'TEST-1_old.json');
    const link = join(ready, 'TEST-1_link.json');
    await writeFile(input, JSON.stringify({ questions: [question] }));
    await writeFile(unrelated, 'never read this malformed file');
    await symlink(target, link);
    for (const args of [['--only'], ['--only', '  '], ['--only', '--dry-run'], ['--only', input + '.typo'],
      ['--only', target], ['--only', link], ['--only', input, '--only', unrelated], ['--onyl', input]]) {
      await expect(importReady(args, root)).rejects.toThrow(/--only/);
    }
    await importReady(['--dry-run', '--only', input], root);
    expect(await readFile(target, 'utf8')).toBe(original);
    expect(await readdir(join(root, 'data-format-v2'))).toEqual(['question-intake']);
    await importReady(['--only', 'data-format-v2/question-intake/TEST-1/_ready/TEST-1_batch.json', '--strict'], root);
    expect(JSON.parse(await readFile(target, 'utf8')).chapters[0].subjects[0].questions).toHaveLength(3);
    expect(await readFile(unrelated, 'utf8')).toBe('never read this malformed file');
    expect(await readdir(ready)).toHaveLength(2);
  });

  if (mode === 'ready') it.each(['_imported', '_rejected'])('preserves previous %s originals on collision', async folder => {
    const archive = join(ready, '..', folder);
    await mkdir(archive);
    const previous = join(archive, 'TEST-1_batch.json');
    await writeFile(previous, 'original');
    const held = folder === '_rejected';
    await writeFile(input, JSON.stringify({ questions: [{ ...question, needsReview: held }] }));
    const importing = importReady(['--move-rejected'], root);
    if (held) await expect(importing).rejects.toThrow(/needsReview/);
    else await importing;
    expect(await readFile(previous, 'utf8')).toBe('original');
    expect(await readdir(archive)).toHaveLength(2);
  });

  if (mode === 'ready') it('preflights the entire queue before writing or archiving', async () => {
    await writeFile(input, JSON.stringify({ questions: [question] }));
    await writeFile(join(ready, 'TEST-1_second.json'), JSON.stringify({ questions: [{ ...question, needsReview: true }] }));
    await expect(importReady(['--dry-run', '--strict'], root)).rejects.toThrow(/needsReview/);
    expect(await readdir(join(root, 'data-format-v2'))).toEqual(['question-intake']);
    await expect(run()).rejects.toThrow(/needsReview/);
    expect(await readFile(target, 'utf8')).toBe(original);
    expect(await readdir(ready)).toHaveLength(2);
    const manifest = JSON.parse(await readFile(join(root, 'data-format-v2/import-manifest.json'), 'utf8'));
    expect(manifest.map((m: { status: string }) => m.status).sort()).toEqual(['FAILED', 'SKIPPED']);
    expect(manifest.every((m: { addedCount: number }) => m.addedCount === 0)).toBe(true);
  });
});
