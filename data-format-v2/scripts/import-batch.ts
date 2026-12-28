import { hasLecture, lectureNumber } from '../../shared/lecture';
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { contentFingerprint, incomingQuestionIssues, questionIdentity, resolveAnswerIndex } from './question-quality';
import { validateModuleFile } from './validate-banks';

type SubjectColor = 'anatomy' | 'histology' | 'physiology' | 'biochem' | 'microbiology' | 'pathology' | 'pharma' | 'clinical' | 'parasitology' | 'psychiatry' | 'ophthalmology' | 'ent';
type QuestionType = 'mcq' | 'truefalse' | 'matching' | 'essay' | 'case' | 'fillblank';

export type QuestionBankFile = {
  schemaVersion: 1;
  meta: { moduleCode: string; moduleName: string; year: number; semester: number; creditPoints: number; totalMarks: number; keywords: string[] };
  chapters: Chapter[];
};

type Chapter = { id: number; title: string; subtitle: string; emoji: string; page: number; lectureRange: string; subjects: Subject[]; keywords?: string[] };
type Subject = { id: SubjectColor; name: string; iconName: string; lectures: string; lectureCount: number; lectureNames?: string[]; lectureNumbers?: number[]; questions: Question[] };

type Question = {
  id: string;
  type: QuestionType;
  lecture: number;
  text: string;
  options?: string[];
  correctIndex?: number;
  pairs?: { premise: string; target: string }[];
  modelAnswer?: string | null;
  explanation: string;
  keyConcept?: string;
  subQuestions?: SubQuestion[];
  blanks?: string[];
  acceptedAnswers?: string[][];
  repetitionCount?: number;

  /* ── Analytics fields (reserved for future usage) ── */
  avgCorrectRate?: number;
  totalAttempts?: number;
  discriminationIndex?: number;
};

type SubQuestion = {
  id: string;
  type: 'mcq' | 'essay' | 'fillblank';
  text: string;
  options?: string[];
  correctIndex?: number;
  modelAnswer?: string;
  explanation: string;
  keyConcept?: string;
  blanks?: string[];
  acceptedAnswers?: string[][];
};

export type IncomingBatch = {
  moduleCode?: string;
  needsReview?: boolean;
  defaultChapterId?: number;
  defaultChapterTitle?: string;
  questions: IncomingQuestion[];
};

type IncomingQuestion = {
  chapterId?: number;
  chapterTitle?: string;
  subject?: string;
  topic?: string;
  lecture?: number;
  type?: QuestionType;
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  correctIndex?: number;
  pairs?: { premise: string; target: string }[];
  modelAnswer?: string;
  explanation?: string;
  needsReview?: boolean;
  reviewReason?: string;
  keyConcept?: string;
  subQuestions?: IncomingSubQuestion[];
  blanks?: string[];
  acceptedAnswers?: string[][];
};

type IncomingSubQuestion = {
  type?: 'mcq' | 'essay' | 'fillblank';
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  correctIndex?: number;
  modelAnswer?: string;
  explanation?: string;
  needsReview?: boolean;
  reviewReason?: string;
  keyConcept?: string;
  blanks?: string[];
  acceptedAnswers?: string[][];
};

export type ImportReport = {
  errors: string[];
  inputPath: string;
  targetPath: string;
  moduleCode: string;
  added: { id: string; chapterId: number; subject: SubjectColor; text: string }[];
  skippedDuplicates: { matchedId: string; text: string }[];
  removedExistingDuplicates: { keptId: string; removedId: string; text: string }[];
  needsReview: { index: number; reason: string; text: string }[];
};

const SUBJECT_DISPLAY: Record<SubjectColor, { name: string; iconName: string; key: string }> = {
  anatomy: { name: 'Anatomy', iconName: 'Bone', key: 'ANAT' },
  histology: { name: 'Histology', iconName: 'Microscope', key: 'HIST' },
  physiology: { name: 'Physiology', iconName: 'Activity', key: 'PHYS' },
  biochem: { name: 'Biochemistry', iconName: 'FlaskConical', key: 'BIOC' },
  microbiology: { name: 'Microbiology', iconName: 'Biohazard', key: 'MICR' },
  pathology: { name: 'Pathology', iconName: 'ShieldAlert', key: 'PATH' },
  pharma: { name: 'Pharmacology', iconName: 'Pill', key: 'PHAR' },
  clinical: { name: 'Clinical', iconName: 'Stethoscope', key: 'CLIN' },
  parasitology: { name: 'Parasitology', iconName: 'Bug', key: 'PARA' },
  psychiatry: { name: 'Psychiatry', iconName: 'Brain', key: 'PSYC' },
  ophthalmology: { name: 'Ophthalmology', iconName: 'Eye', key: 'OPHT' },
  ent: { name: 'E.N.T.', iconName: 'Ear', key: 'ENT' }
};

// A sibling file keeps an interrupted write out of the runtime JSON catalog.
export async function replaceBank(target: string, original: string, bank: QuestionBankFile) {
  const pending = target + '.pending';
  const file = await open(pending, 'wx');
  try {
    await file.writeFile(JSON.stringify(bank, null, 2) + '\n', 'utf8');
    await file.sync();
    if (await readFile(target, 'utf8') !== original) throw new Error('Bank changed during review: ' + target);
    await rename(pending, target);
  } catch (error) {
    await unlink(pending);
    throw error;
  } finally {
    await file.close();
  }
}

export async function importBatch(args: string[]): Promise<void> {
  const allowCrossChapter = args.includes('--allow-cross-chapter-duplicates');
  const dryRun = args.includes('--dry-run');
  const positionalArgs = args.filter((arg) => !arg.startsWith('--'));
  const [inputPath, targetPath] = positionalArgs;

  if (!inputPath || !targetPath || positionalArgs.length !== 2 ||
      args.some(arg => arg.startsWith('--') && !['--allow-cross-chapter-duplicates', '--dry-run', '--strict'].includes(arg))) {
    throw new Error('Usage: npx tsx data-format-v2/scripts/import-batch.ts [--dry-run] [--allow-cross-chapter-duplicates] <incoming-batch.json> <target-module.json>');
  }

  if (resolve(inputPath) === resolve(targetPath)) throw new Error('The input and target must be separate files.');
  const batch = JSON.parse(await readFile(inputPath, 'utf8')) as IncomingBatch;
  const original = await readFile(targetPath, 'utf8');
  const bank = JSON.parse(original) as QuestionBankFile;

  const report = mergeBatch(batch, bank, inputPath, targetPath, allowCrossChapter);
  const reportPath = inputPath.slice(0, inputPath.length - extname(inputPath).length) + '.import-report.json';
  if (resolve(reportPath) === resolve(targetPath)) throw new Error('Report would overwrite the target bank.');
  if (!dryRun) {
    if (!report.errors.length && report.added.length) await replaceBank(targetPath, original, bank);
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }
  if (report.errors.length) throw new Error(report.errors.join('\n'));
  console.log(dryRun ? 'Would add' : 'Added', report.added.length, 'questions');
  console.log('Skipped', report.skippedDuplicates.length, 'incoming duplicates');
}

export function mergeBatch(batch: IncomingBatch, bank: QuestionBankFile, inputPath: string, targetPath: string, allowCrossChapter = false): ImportReport {
  if (batch.needsReview) throw new Error('Batch marked needsReview.');
  if (!Array.isArray(batch.questions) || !batch.questions.length) throw new Error('Batch has no questions.');
  if (bank.schemaVersion !== 1) throw new Error(`Unsupported schemaVersion in ${targetPath}`);
  if (batch.moduleCode && batch.moduleCode !== bank.meta.moduleCode) {
    throw new Error(`Batch moduleCode ${batch.moduleCode} does not match target ${bank.meta.moduleCode}`);
  }

  const report: ImportReport = { errors: [], inputPath, targetPath, moduleCode: bank.meta.moduleCode, added: [], skippedDuplicates: [], removedExistingDuplicates: [], needsReview: [] };
  // Moved questions keep their IDs even after switching chapters.
  const sequences = new Map<string, number>();
  const duplicates = new Map<string, { chapterId: number; question: Question; existing: boolean }[]>();
  for (const chapter of bank.chapters) {
    for (const subject of chapter.subjects) {
      for (const q of subject.questions) {
        const match = /^(.*-)(\d+)$/.exec(q.id);
        if (match) sequences.set(match[1], Math.max(sequences.get(match[1]) ?? 0, Number(match[2])));
        const question = { ...q, text: cleanStarText(q.text) };
        const identity = questionIdentity(question);
        const matches = duplicates.get(identity) ?? [];
        matches.push({ chapterId: chapter.id, question, existing: true });
        duplicates.set(identity, matches);
      }
    }
  }

  batch.questions.forEach((incoming, index) => {
    const text = incoming.text ?? incoming.question ?? '';

    const issues = incomingQuestionIssues(incoming);
    if (issues.length) {
      report.needsReview.push({ index, reason: issues.join(' '), text });
      return;
    }

    const chapterId = incoming.chapterId ?? batch.defaultChapterId;
    const title = incoming.chapterTitle ?? (incoming.chapterId == null ? batch.defaultChapterTitle : undefined);
    const candidates = bank.chapters.filter(ch =>
      (chapterId == null || ch.id === chapterId) &&
      (!title || [ch.title, ch.subtitle].some(value => value?.trim() && normalize(value) === normalize(title))));
    if ((chapterId != null || title) && candidates.length !== 1) {
      report.needsReview.push({ index, reason: 'Missing, conflicting or ambiguous chapter.', text });
      return;
    }
    const scoped = { ...bank, chapters: candidates };
    const route = resolveSmartRouting(scoped, incoming) ?? resolveContentRouting(scoped, incoming);
    const chapter = route?.chapter ?? (candidates.length === 1 ? candidates[0] : undefined);
    const subjectId = incoming.subject ? inferSubject(incoming.subject) : route?.subjectId;
    if (!chapter || !subjectId) {
      report.needsReview.push({ index, reason: 'Supply the reviewed chapter and canonical subject.', text });
      return;
    }
    const destination = chapter.subjects.find(s => s.id === subjectId) ?? { lectureCount: 1 };
    const lecture = incoming.lecture ?? route?.lecture ??
      (destination.lectureCount === 1 ? lectureNumber(destination, 0) : undefined);
    if (lecture == null || !hasLecture(destination, lecture)) {
      report.needsReview.push({ index, reason: 'Supply a lecture within the subject range.', text });
      return;
    }

    const prefix = bank.meta.moduleCode.replace(/-/g, '') + '-CH' + chapter.id + '-' + SUBJECT_DISPLAY[subjectId].key + '-';
    const sequence = (sequences.get(prefix) ?? 0) + 1;
    const converted = convertQuestion(incoming, prefix + String(sequence).padStart(4, '0'), lecture);
    const identity = questionIdentity(converted);
    const matches = duplicates.get(identity) ?? [];
    const conflict = matches.find(m => contentFingerprint(m.question) !== contentFingerprint(converted));
    if (conflict) {
      report.needsReview.push({ index, reason: 'Answer conflicts with ' + conflict.question.id + ' for identical alternatives.', text });
      return;
    }
    const duplicate = matches.find(m => !allowCrossChapter || m.chapterId === chapter.id);
    if (duplicate) {
      // Existing records may have owner edits bound to the exact base hash.
      if (!duplicate.existing) duplicate.question.repetitionCount = (duplicate.question.repetitionCount ?? 1) + 1;
      report.skippedDuplicates.push({ matchedId: duplicate.question.id, text: converted.text });
      return;
    }

    if (sequence > 9999) throw new Error('Question ID sequence overflow for ' + prefix + sequence);
    sequences.set(prefix, sequence);
    const subject = getOrCreateSubject(chapter, subjectId);
    subject.questions.push(converted);
    matches.push({ chapterId: chapter.id, question: converted, existing: false });
    duplicates.set(identity, matches);
    report.added.push({ id: converted.id, chapterId: chapter.id, subject: subjectId, text: converted.text });
  });

  report.errors = [
    ...report.needsReview.map(item => 'Question ' + (item.index + 1) + ': ' + item.reason),
    ...validateModuleFile(bank),
  ];
  if (report.errors.length) report.added = [];
  return report;
}

const SUBJECT_KEYWORDS_AND_IDS = [
  'anatomy', 'histology', 'physiology', 'biochem', 'biochemistry',
  'microbiology', 'pathology', 'pharma', 'pharmacology', 'clinical',
  'parasitology', 'psychiatry', 'ophthalmology', 'ent'
];

export function resolveSmartRouting(bank: QuestionBankFile, incoming: IncomingQuestion): { chapter: Chapter; subjectId: SubjectColor; lecture: number } | null {
  const topic = incoming.topic?.trim();
  const subject = incoming.subject?.trim();
  const chapterTitle = incoming.chapterTitle?.trim();

  const explicitSubjectId = subject ? inferSubject(subject) : null;

  // Try matching against lectureNames
  const candidates = [topic, subject, chapterTitle].filter((c): c is string => typeof c === 'string' && c.length > 0);

  for (const candidate of candidates) {
    const normalizedCandidate = normalize(candidate);
    if (!normalizedCandidate) continue;

    for (const chapter of bank.chapters) {
      for (const subjectObj of chapter.subjects) {
        if (explicitSubjectId && subjectObj.id !== explicitSubjectId) continue;
        if (!subjectObj.lectureNames) continue;

        // 1. Exact match first
        const exactIndex = subjectObj.lectureNames.findIndex(name => normalize(name) === normalizedCandidate);
        if (exactIndex !== -1) {
          return {
            chapter,
            subjectId: subjectObj.id,
            lecture: lectureNumber(subjectObj, exactIndex)
          };
        }

        // 2. Substring match, but only if it's not a generic subject header
        if (!subjectObj.lectureNumbers && !SUBJECT_KEYWORDS_AND_IDS.includes(normalizedCandidate)) {
          const subIndex = subjectObj.lectureNames.findIndex(name => {
            const normalizedName = normalize(name);
            return normalizedName.includes(normalizedCandidate) || normalizedCandidate.includes(normalizedName);
          });
          if (subIndex !== -1) {
            return {
              chapter,
              subjectId: subjectObj.id,
              lecture: subIndex + 1
            };
          }
        }
      }
    }
  }

  return null;
}

/**
 * Content-based routing fallback: scans the question text itself against all
 * lectureNames in the bank. Used when topic/subject/chapterTitle metadata is
 * missing or did not match any lectureNames. Tokenizes the question text and
 * scores each lecture by counting how many of its significant words appear
 * in the question. Requires a minimum confidence threshold to avoid false positives.
 */
export function resolveContentRouting(bank: QuestionBankFile, incoming: IncomingQuestion): { chapter: Chapter; subjectId: SubjectColor; lecture: number } | null {
  const questionText = normalize(incoming.text ?? incoming.question ?? '');
  if (!questionText || questionText.length < 10) return null; // Too short to reliably match

  const questionWords = new Set(questionText.split(/\s+/).filter(w => w.length > 2));
  if (questionWords.size === 0) return null;

  const subject = incoming.subject?.trim();
  const explicitSubjectId = subject ? inferSubject(subject) : null;

  let bestMatch: { chapter: Chapter; subjectId: SubjectColor; lecture: number } | null = null;
  let bestScore = 0;

  for (const chapter of bank.chapters) {
    for (const subjectObj of chapter.subjects) {
      if (explicitSubjectId && subjectObj.id !== explicitSubjectId) continue;
      // Recovered topic labels describe question groups, not an official syllabus.
      // Require reviewed numbers or exact names instead of guessing from stems.
      if (!subjectObj.lectureNames || subjectObj.lectureNumbers) continue;

      for (let i = 0; i < subjectObj.lectureNames.length; i++) {
        const lectureName = subjectObj.lectureNames[i];
        const lectureWords = normalize(lectureName).split(/\s+/).filter(w => w.length > 2);
        if (lectureWords.length === 0) continue;

        // Count how many significant words from the lecture name appear in the question text
        let hits = 0;
        for (const lw of lectureWords) {
          // Skip generic words that would cause false positives
          if (['the', 'and', 'function', 'introduction', 'physiology', 'anatomy', 'histology', 'biochemistry', 'clinical', 'pathology', 'pharmacology', 'microbiology'].includes(lw)) continue;
          for (const qw of questionWords) {
            if (qw === lw || (lw.length >= 5 && (qw.includes(lw) || lw.includes(qw)))) {
              hits++;
              break;
            }
          }
        }

        // Score = proportion of lecture name words found in question text
        // Only count non-generic words for scoring
        const significantLectureWords = lectureWords.filter(w => !['the', 'and', 'function', 'introduction', 'physiology', 'anatomy', 'histology', 'biochemistry', 'clinical', 'pathology', 'pharmacology', 'microbiology'].includes(w));
        if (significantLectureWords.length === 0) continue;

        const score = hits / significantLectureWords.length;

        // Require at least 50% of significant lecture words to match AND at least 2 hits
        // (or 1 hit if the lecture name has only 1 significant word AND that word is 6+ chars)
        const minHits = significantLectureWords.length === 1 && significantLectureWords[0].length >= 6 ? 1 : 2;
        if (score >= 0.5 && hits >= minHits && score > bestScore) {
          bestScore = score;
          bestMatch = {
            chapter,
            subjectId: subjectObj.id,
            lecture: i + 1
          };
        }
      }
    }
  }

  return bestMatch;
}

function getOrCreateSubject(chapter: Chapter, subjectId: SubjectColor): Subject {
  const existing = chapter.subjects.find((subject) => subject.id === subjectId);
  if (existing) return existing;

  const display = SUBJECT_DISPLAY[subjectId];
  const created: Subject = {
    id: subjectId,
    name: display.name,
    iconName: display.iconName,
    lectures: chapter.lectureRange,
    lectureCount: 1,
    questions: []
  };
  chapter.subjects.push(created);
  return created;
}

function convertQuestion(incoming: IncomingQuestion, id: string, lecture: number): Question {
  const type = inferType(incoming);
  const base = {
    id,
    type,
    lecture,
    text: cleanStarText(incoming.text ?? incoming.question ?? ''),
    explanation: incoming.explanation ?? '',
    keyConcept: incoming.keyConcept
  };

  if (type === 'essay') return { ...base, type, modelAnswer: incoming.modelAnswer ?? '' };
  if (type === 'matching') return { ...base, type, pairs: incoming.pairs ?? [] };
  if (type === 'fillblank') return { ...base, type, blanks: incoming.blanks ?? [], acceptedAnswers: incoming.acceptedAnswers };
  if (type === 'case') return { ...base, type, subQuestions: (incoming.subQuestions ?? []).map((subQuestion, index) => convertSubQuestion(subQuestion, `${id}-SQ${index + 1}`)) };

  const options = incoming.options ?? (type === 'truefalse' ? ['True', 'False'] : []);
  return { ...base, type, options, correctIndex: resolveAnswerIndex(incoming, options), modelAnswer: incoming.modelAnswer ?? null };
}

function convertSubQuestion(incoming: IncomingSubQuestion, id: string): SubQuestion {
  const type = (incoming.type === 'essay' || incoming.type === 'fillblank') ? incoming.type : 'mcq';
  const base = {
    id,
    type,
    text: incoming.text ?? incoming.question ?? '',
    explanation: incoming.explanation ?? '',
    keyConcept: incoming.keyConcept
  };

  if (type === 'essay') return { ...base, type, modelAnswer: incoming.modelAnswer ?? '' };
  if (type === 'fillblank') return { ...base, type, blanks: incoming.blanks ?? [], acceptedAnswers: incoming.acceptedAnswers };

  const options = incoming.options ?? [];
  return { ...base, type, options, correctIndex: resolveAnswerIndex(incoming, options) };
}

function inferType(question: IncomingQuestion): QuestionType {
  if (question.type) return question.type;
  if (question.subQuestions?.length) return 'case';
  if (question.pairs?.length) return 'matching';
  if (question.blanks?.length) return 'fillblank';
  if (question.options?.length) return question.options.length === 2 && question.options.every((option) => /^(true|false)$/i.test(option)) ? 'truefalse' : 'mcq';
  return 'essay';
}

function inferSubject(value: string): SubjectColor | null {
  const normalized = normalize(value);
  if (normalized.includes('anatomy')) return 'anatomy';
  if (normalized.includes('histology') || normalized.includes('histo')) return 'histology';
  if (normalized.includes('physiology') || normalized.includes('physio')) return 'physiology';
  if (normalized.includes('biochem')) return 'biochem';
  if (normalized.includes('micro') || normalized.includes('bacter') || normalized.includes('virus') || normalized.includes('fung')) return 'microbiology';
  if (normalized.includes('parasit')) return 'parasitology';
  if (normalized.includes('pathology') || normalized.includes('patho')) return 'pathology';
  if (normalized.includes('pharma')) return 'pharma';
  if (normalized.includes('psychiatry') || normalized.includes('psychiat') || normalized.includes('behavioral') || normalized.includes('psychology')) return 'psychiatry';
  if (normalized.includes('ophthalmology') || normalized.includes('ophthalm') || normalized.includes('eye')) return 'ophthalmology';
  if (normalized.includes('ent') || normalized.includes('ear') || normalized.includes('nose') || normalized.includes('throat') || normalized.includes('otorhinolaryngology')) return 'ent';
  if (normalized.includes('clinical') || normalized.includes('case')) return 'clinical';
  return null;
}

function cleanStarText(text: string): string {
  return text.replace(/(?:\s*\*+)?\s*★+\s*$/g, '').trim();
}

export function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

const isMain = typeof process !== 'undefined' && process.argv[1] && (
  process.argv[1].endsWith('import-batch.ts')
);

if (isMain) {
  importBatch(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
