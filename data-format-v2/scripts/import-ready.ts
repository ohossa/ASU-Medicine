import { lstat, realpath, mkdir, readFile, writeFile, unlink, copyFile } from 'node:fs/promises';
import { constants, globSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { mergeBatch, replaceBank, type IncomingBatch, type ImportReport, type QuestionBankFile } from './import-batch';
export { normalize, resolveSmartRouting } from './import-batch';

export async function importReady(args: string[], root = '.') {
  const selector = args.indexOf('--only');
  const selected = selector < 0 ? undefined : args[selector + 1];
  const flags = selector < 0 ? args : [...args.slice(0, selector), ...args.slice(selector + 2)];
  if ((selector >= 0 && (!selected?.trim() || selected.startsWith('--'))) || flags.some(arg => !['--dry-run', '--strict', '--move-rejected'].includes(arg))) {
    throw new Error('Usage: import-ready.ts [--only <file>] [--dry-run] [--strict] [--move-rejected]. Validation is always required.');
  }
  const dryRun = args.includes('--dry-run');
  const moveRejected = args.includes('--move-rejected');
  const dataDir = join(root, 'data-format-v2');
  const manifestPath = join(dataDir, 'import-manifest.json');
  const pending = globSync('question-intake/**/_ready/*.json', { cwd: dataDir })
    .filter(path => !path.endsWith('.import-report.json'))
    .filter(path => !selected || resolve(dataDir, path) === resolve(root, selected)).sort();
  if (selected && pending.length !== 1) throw new Error('--only must select one existing _ready batch.');
  const realDataDir = await realpath(dataDir);
  for (const path of pending) {
    const file = join(dataDir, path);
    if (!(await lstat(file)).isFile() || await realpath(file) !== resolve(realDataDir, path)) {
      throw new Error('Expected a regular file under _ready for --only or bulk import.');
    }
  }
  if (!pending.length) {
    console.log('No pending batches found in any _ready folder.');
    return;
  }

  // Stage all batches against the same in-memory bank before any target write.
  const targets = globSync('src/imports/**/*.json', { cwd: root });
  const banks = new Map<string, { original: string; bank: QuestionBankFile }>();
  const reports: ImportReport[] = [];
  for (const path of pending) {
    const inputPath = join(dataDir, path);
    let moduleCode = basename(path).match(/^([A-Z0-9-]+-\d+)/)?.[1] ?? '';
    let targetPath = '';
    try {
      const batch: IncomingBatch = JSON.parse(await readFile(inputPath, 'utf8'));
      moduleCode = batch.moduleCode ?? moduleCode;
      if (!moduleCode) throw new Error('Missing moduleCode.');
      const matches = targets.filter(t => basename(t) === moduleCode + '.json');
      if (matches.length !== 1) throw new Error('Expected exactly one target bank for ' + moduleCode);
      targetPath = join(root, matches[0]);
      let staged = banks.get(targetPath);
      if (!staged) {
        const original = await readFile(targetPath, 'utf8');
        staged = { original, bank: JSON.parse(original) };
        banks.set(targetPath, staged);
      }
      const { bank } = staged;
      if (bank.meta.moduleCode !== moduleCode) throw new Error('Target moduleCode mismatch.');
      reports.push(mergeBatch(batch, bank, inputPath, targetPath));
    } catch (err) {
      reports.push({ inputPath, targetPath, moduleCode, added: [], skippedDuplicates: [], removedExistingDuplicates: [], needsReview: [], errors: [(err as Error).message] });
    }
  }

  const errors = reports.flatMap(r => r.errors.map(e => r.inputPath + ': ' + e));
  const timestamp = new Date().toISOString();
  const stamp = timestamp.replace(/\D/g, '');
  const updates = reports.map(report => {
    const status = report.errors.length ? 'FAILED' : errors.length ? 'SKIPPED' : 'SUCCESS';
    if (errors.length) report.added = [];
    return {
      timestamp, moduleCode: report.moduleCode, sourceFile: report.inputPath, status,
      addedCount: report.added.length, skippedDuplicatesCount: report.skippedDuplicates.length,
      removedExistingDuplicatesCount: 0, needsReviewCount: report.needsReview.length, errors: report.errors,
      reportPath: join(dirname(report.inputPath), '..', '_reports', basename(report.inputPath, '.json') + '_' + stamp + '.import-report.json'),
    };
  });
  if (!dryRun) {
    let manifest: unknown[] = [];
    try {
      manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
      if (!Array.isArray(manifest)) throw new Error('Invalid import manifest.');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
    if (!errors.length) {
      const changed = new Set(reports.filter(r => r.added.length).map(r => r.targetPath));
      for (const [targetPath, { bank, original }] of banks) {
        if (!changed.has(targetPath)) continue;
        const { year, semester, moduleCode } = bank.meta;
        const dir = join(dataDir, 'backups', 'year-' + year, 'semester-' + semester, moduleCode);
        await mkdir(dir, { recursive: true });
        await copyFile(targetPath, join(dir, moduleCode + '_' + stamp + '.json'), constants.COPYFILE_EXCL);
        await replaceBank(targetPath, original, bank);
      }
    }
    for (const [index, update] of updates.entries()) {
      await mkdir(dirname(update.reportPath), { recursive: true });
      await writeFile(update.reportPath, JSON.stringify({ ...reports[index], status: update.status }, null, 2) + '\n', 'utf8');
      if (update.status === 'SUCCESS' || (update.status === 'FAILED' && moveRejected)) {
        const dir = join(dirname(update.sourceFile), '..', update.status === 'SUCCESS' ? '_imported' : '_rejected');
        await mkdir(dir, { recursive: true });
        const destination = join(dir, basename(update.sourceFile));
        try {
          await copyFile(update.sourceFile, destination, constants.COPYFILE_EXCL);
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
          await copyFile(update.sourceFile, destination.slice(0, -5) + '_' + stamp + '.json', constants.COPYFILE_EXCL);
        }
        await unlink(update.sourceFile);
      }
    }
    await writeFile(manifestPath, JSON.stringify([...manifest, ...updates], null, 2) + '\n', 'utf8');
  }
  if (dryRun) console.log('Dry run only. No files written.');
  console.table(updates.map(({ moduleCode, status, addedCount, skippedDuplicatesCount, needsReviewCount }) =>
    ({ moduleCode, status, addedCount, skippedDuplicatesCount, needsReviewCount })));
  if (errors.length) throw new Error(errors.join('\n'));
}

if (process.argv[1]?.endsWith('import-ready.ts')) {
  importReady(process.argv.slice(2)).catch(err => {
    console.error('Pipeline error:', err);
    process.exitCode = 1;
  });
}
