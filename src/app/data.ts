import { visiblePracticeChapters } from './lib/practiceOrder';
import {contentRevision} from './loading/contentRevision';
import {captureLearningSourceBank,resolveLearningQuestionVersions,type LearningRawBank} from './loading/learningQuestionVersions';
import manifestJson from './generated/bankManifest.json';
import {createResourceLoader} from './loading/resources';
import { cleanQuestionStem } from './utils/questionStem';
import { urogenitalExplanation } from './utils/urogenitalExplanation';
import { applyPublishedEdits } from './lib/publishedEdits';
import type { ChapterData, Question, SubjectColor, SubjectData, SubQuestion } from './types';
import { assignDefaultDifficulty, assignDefaultBloomLevel } from './lib/assignDefaultDifficulty';

// ── Practical Bank Lazy Loading (MGL-3) ──────────────────────────────────────────
let mgl3PracticalChapters: any[] = [];
let practicalLoadingPromise: Promise<void> | null = null;

export const isPracticalDataLoaded = (code: string) =>
  code.toUpperCase() !== 'MGL-3' || mgl3PracticalChapters.length > 0;

export async function ensurePracticalDataLoaded(code: string): Promise<void> {
  if (code.toUpperCase() !== 'MGL-3') return;
  if (mgl3PracticalChapters.length > 0) return;
  if (!practicalLoadingPromise) {
    practicalLoadingPromise = import('./data/practical/mgl-3-practical.json')
      .then((mod) => {
        mgl3PracticalChapters = (mod.default || mod) as any[];
      })
      .catch((err) => {
        practicalLoadingPromise = null;
        throw err;
      });
  }
  await practicalLoadingPromise;
}

// Glob all JSON files under src/imports recursively at build time (lazy)
const globbedFiles = import.meta.glob('../imports/**/*.json');

// ── Raw JSON types ─────────────────────────────────────────────────────────────

type RawSubQuestion = {
  id: string;
  type: 'mcq' | 'essay';
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  modelAnswer?: string;
  explanation?: string;
  keyConcept?: string;
};

type RawQuestion = {
  repetitionCount?: number;
  id: number;
  type?: 'mcq' | 'truefalse' | 'matching' | 'essay' | 'case' | 'fillblank';
  question?: string;
  text?: string;
  options?: string[];
  correctAnswer?: string;
  pairs?: { premise: string; target: string }[];
  modelAnswer?: string;
  explanation?: string;
  keyConcept?: string;
  subQuestions?: RawSubQuestion[];
  blanks?: string[];          // correct answers for ___ blanks
  acceptedAnswers?: string[][];  // optional extra accepted answers per blank
};

type RawTopic = {
  topic: string;
  questions: RawQuestion[];
};

type RawChapter = {
  chapterTitle: string;
  topics: RawTopic[];
};

// ── V2 JSON Raw Types ─────────────────────────────────────────────────────────

type V2RawQuestion = {
  contentVersion?: string;
  id: string | number;
  type: Question['type'];
  text?: string;
  question?: string;
  lecture?: number;
  options?: string[];
  correctIndex?: number;
  correctAnswer?: string;
  pairs?: { premise: string; target: string }[];
  modelAnswer?: string;
  explanation?: string;
  keyConcept?: string;
  subQuestions?: Array<{
    id: string;
    type: 'mcq' | 'essay';
    question?: string;
    text?: string;
    options?: string[];
    correctIndex?: number;
    modelAnswer?: string;
    explanation?: string;
    keyConcept?: string;
  }>;
  blanks?: string[];
  acceptedAnswers?: string[][];
  difficulty?: 1 | 2 | 3 | 4 | 5;
  bloomLevel?: Question['bloomLevel'];
  tags?: string[];
  estimatedTimeSeconds?: number;
  imageUrl?: string;
  media?: Question['media'];
  avgCorrectRate?: number;
  totalAttempts?: number;
  discriminationIndex?: number;
};

type V2RawSubject = {
  id: string;
  name: string;
  iconName: string;
  lectures?: string;
  lectureCount?: number;
  lectureNames?: string[];
  lectureNumbers?: number[];
  questions: V2RawQuestion[];
};

type V2RawChapter = {
  bankSection?: ChapterData['bankSection'];
  examPeriod?: ChapterData['examPeriod'];
  accentColor?: SubjectColor;
  id?: number;
  title?: string;
  subtitle?: string;
  emoji?: string;
  page?: number;
  lectureRange?: string;
  subjects?: V2RawSubject[];
};

type V2RawData = {
  schemaVersion?: number;
  meta?: {
    moduleCode?: string;
    [key: string]: unknown;
  };
  chapters?: V2RawChapter[];
  [key: string]: unknown;
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function letterToIndex(letter: string): number {
  return letter.toUpperCase().charCodeAt(0) - 65; // A→0, B→1, …
}

function topicToColor(topic: string): SubjectColor {
  const t = topic.toLowerCase();
  if (t.includes('anatomy')) return 'anatomy';
  if (t.includes('histology')) return 'histology';
  if (t.includes('physiology')) return 'physiology';
  if (t.includes('biochem')) return 'biochem';
  if (t.includes('parasit')) return 'parasitology';
  if (t.includes('psychiat')) return 'psychiatry';
  if (t.includes('ophthalm') || t.includes('eye')) return 'ophthalmology';
  if (t.includes('ent') || t.includes('ear') || t.includes('hearing') || t.includes('smell') || t.includes('taste') || t.includes('oto')) return 'ent';
  if (t.includes('micro') || t.includes('bacter') || t.includes('virus') || t.includes('fung')) return 'microbiology';
  if (t.includes('pathology')) return 'pathology';
  if (t.includes('pharmacology') || t.includes('pharma')) return 'pharma';
  if (t.includes('clinical') || t.includes('case')) return 'clinical';
  return 'physiology'; // fallback
}

const colorToName: Record<SubjectColor, string> = {
  anatomy: 'Anatomy',
  histology: 'Histology',
  physiology: 'Physiology',
  biochem: 'Biochemistry',
  microbiology: 'Microbiology',
  pathology: 'Pathology',
  pharma: 'Pharmacology',
  clinical: 'Clinical',
  parasitology: 'Parasitology',
  psychiatry: 'Psychiatry',
  ophthalmology: 'Ophthalmology',
  ent: 'E.N.T.',
};

const colorToIcon: Record<SubjectColor, string> = {
  anatomy: 'Bone',
  histology: 'Microscope',
  physiology: 'Activity',
  biochem: 'FlaskConical',
  microbiology: 'Biohazard',
  pathology: 'ShieldAlert',
  pharma: 'Pill',
  clinical: 'Stethoscope',
  parasitology: 'Bug',
  psychiatry: 'Brain',
  ophthalmology: 'Eye',
  ent: 'Ear',
};

const SUBJECT_ORDER: SubjectColor[] = [
  'anatomy',
  'histology',
  'physiology',
  'biochem',
  'microbiology',
  'parasitology',
  'pathology',
  'pharma',
  'psychiatry',
  'ophthalmology',
  'ent',
  'clinical',
];

function transformSubQuestion(sq: RawSubQuestion, parentId: number): SubQuestion {
  const textVal = cleanQuestionStem(sq.question || sq.text || '');
  const parts = sq.id.split('_');
  const suffix = parts.length > 1 ? parts[1] : sq.id;
  const newSubId = `${parentId}_${suffix}`;

  if (sq.type === 'essay') {
    return {
      id: newSubId,
      type: 'essay',
      text: textVal,
      modelAnswer: sq.modelAnswer || '',
      explanation: sq.explanation || '',
      keyConcept: sq.keyConcept,
    };
  }

  const options = sq.options || [];
  const idx = sq.correctAnswer ? letterToIndex(sq.correctAnswer) : 0;
  return {
    id: newSubId,
    type: 'mcq',
    text: textVal,
    options,
    correctIndex: idx >= 0 && idx < options.length ? idx : 0,
    explanation: sq.explanation || '',
    keyConcept: sq.keyConcept,
  };
}

function extractStarRepetitionCount(text: string): { text: string; count?: number } {
  const match = text.match(/(?:\s*\*+)?\s*(★+)\s*$/);
  if (!match) return { text: text.trim() };
  const starCount = match[1].length;
  return { text: text.replace(/(?:\s*\*+)?\s*★+\s*$/, '').trim(), count: starCount * 2 };
}

function transformQuestion(q: RawQuestion, color: SubjectColor, idOffset: number): Question {
  const rawType = q.type || 'essay'; // default to essay if not specified
  const textVal = q.question || q.text || '';
  const { text: cleanText, count: starCount } = extractStarRepetitionCount(cleanQuestionStem(textVal));
  const uniqueId = q.id + idOffset;

  if (rawType === 'case') {
    return {
      id: uniqueId,
      type: 'case',
      text: cleanText,
      lecture: 1,
      subjectColor: color,
      explanation: q.explanation || '',
      keyConcept: q.keyConcept,
      subQuestions: (q.subQuestions || []).map(sq => transformSubQuestion(sq, uniqueId)),
      repetitionCount: starCount ?? q.repetitionCount,
    };
  }

  if (rawType === 'matching') {
    return {
      id: uniqueId,
      type: 'matching',
      text: cleanText,
      lecture: 1,
      subjectColor: color,
      pairs: q.pairs || [],
      explanation: q.explanation || '',
      keyConcept: q.keyConcept,
      repetitionCount: starCount ?? q.repetitionCount,
    };
  }

  if (rawType === 'essay') {
    return {
      id: uniqueId,
      type: 'essay',
      text: cleanText,
      lecture: 1,
      subjectColor: color,
      modelAnswer: q.modelAnswer || '',
      explanation: q.explanation || '',
      keyConcept: q.keyConcept,
      repetitionCount: starCount ?? q.repetitionCount,
    };
  }

  if (rawType === 'fillblank') {
    return {
      id: uniqueId,
      type: 'fillblank',
      text: cleanText,
      lecture: 1,
      subjectColor: color,
      blanks: q.blanks || [],
      acceptedAnswers: q.acceptedAnswers,
      explanation: q.explanation || '',
      keyConcept: q.keyConcept,
      repetitionCount: starCount ?? q.repetitionCount,
    };
  }

  const options = q.options || [];
  const idx = q.correctAnswer ? letterToIndex(q.correctAnswer) : 0;
  const isTrueFalse =
    rawType === 'truefalse' ||
    (options.length === 2 &&
      options[0]?.toLowerCase().startsWith('true') &&
      options[1]?.toLowerCase().startsWith('false'));

  return {
    id: uniqueId,
    type: isTrueFalse ? 'truefalse' : 'mcq',
    text: cleanText,
    lecture: 1,
    subjectColor: color,
    options,
    correctIndex: idx >= 0 && idx < options.length ? idx : 0,
    explanation: q.explanation || '',
    keyConcept: q.keyConcept,
    repetitionCount: starCount ?? q.repetitionCount,
  };
}

// ── Chapter metadata (Endocrine Handcrafted) ───────────────────────────────────

const CHAPTER_META = [
  {
    id: 1,
    emoji: '🧠',
    page: 1,
    subtitle: 'Pituitary Gland',
    lectureRange: 'Section 1',
    accentColor: 'physiology' as SubjectColor,
  },
  {
    id: 2,
    emoji: '🦋',
    page: 70,
    subtitle: 'Thyroid & Parathyroid',
    lectureRange: 'Section 2',
    accentColor: 'anatomy' as SubjectColor,
  },
  {
    id: 3,
    emoji: '⚡',
    page: 132,
    subtitle: 'Adrenal Gland',
    lectureRange: 'Section 3',
    accentColor: 'pharma' as SubjectColor,
  },
  {
    id: 4,
    emoji: '🫀',
    page: 168,
    subtitle: 'Endocrine Pancreas',
    lectureRange: 'Section 4',
    accentColor: 'biochem' as SubjectColor,
  },
  {
    id: 5,
    emoji: '💉',
    page: 212,
    subtitle: 'Diabetes & Metabolic Disorders',
    lectureRange: 'Section 5',
    accentColor: 'pathology' as SubjectColor,
  },
];

// ── Module Metadata & Keywords ─────────────────────────────────────────────────

export interface ModuleInfo {
  code: string;
  name: string;
  cp: number;
  marks?: number | null;
  keywords: string[];
}

export const SYLLABUS_MODULES: Record<number, Record<number, ModuleInfo[]>> = {
  1: {
    1: [
      { code: 'IAE-1', name: 'Introduction to Anatomy & Embryology', cp: 5, marks: 100, keywords: ['anatomy', 'embryology', 'iae', 'intro anatomy', 'intro-anatomy', 'embryo', 'developmental anatomy', 'general anatomy'] },
      { code: 'IPHY-1', name: 'Introduction to Physiology', cp: 4, marks: 80, keywords: ['physiology', 'iphy', 'physio', 'intro-physiology', 'intro physiology', 'general physiology', 'cellular physiology'] },
      { code: 'IBM-1', name: 'Introduction to Medical Biochemistry', cp: 3, marks: 60, keywords: ['biochem', 'biochemistry', 'ibm', 'biochemical', 'medical biochemistry', 'intro biochemistry', 'molecular biochemistry'] },
      { code: 'IHC-1', name: 'Introduction to Histology & Cell Biology', cp: 3, marks: 60, keywords: ['histology', 'ihc', 'cell biology', 'cell', 'histo', 'intro histology', 'general histology', 'cytology'] },
      { code: 'MIM-1', name: 'Immunology Module', cp: 3, marks: 60, keywords: ['immunology', 'immuno', 'mim', 'immune', 'lymphoid', 'antibodies', 'antigens'] },
      { code: 'MBMG-1', name: 'Molecular Biology and Medical Genetics Module', cp: 3, marks: 60, keywords: ['molecular', 'genetics', 'mbmg', 'genetics module', 'molecular biology', 'medical genetics', 'dna', 'rna', 'gene'] },
      { code: 'P1-1', name: 'Introduction to Information & Communication Technology (ICT) and Medical Terminology', cp: 1.5, marks: 30, keywords: ['ict', 'terminology', 'medical terminology', 'information technology', 'communication technology'] },
      { code: 'P2-1', name: 'Presentation Skills - Learning Skills - Time Management', cp: 1.5, marks: 30, keywords: ['presentation', 'skills', 'time management', 'learning skills', 'presentation skills'] },
      { code: 'ASU101', name: 'Societal Issues', cp: 3, marks: null, keywords: ['asu101', 'societal', 'issues', 'university requirement'] },
    ],
    2: [
      { code: 'IPAT-1', name: 'Introduction to Pathology', cp: 5, marks: 100, keywords: ['pathology', 'ipat', 'patho', 'intro pathology', 'general pathology', 'cell injury', 'inflammation'] },
      { code: 'IPHA-1', name: 'Introduction to Clinical Pharmacology', cp: 4, marks: 80, keywords: ['pharmacology', 'pharma', 'ipha', 'pharmacology module', 'intro pharma', 'clinical pharmacology', 'pharmacokinetics', 'pharmacodynamics'] },
      { code: 'MINF-1', name: 'Infection Module', cp: 4.5, marks: 90, keywords: ['infection', 'infect', 'minf', 'microbiology', 'parasitology', 'micro', 'parasite', 'bacteria', 'viruses', 'fungi', 'mycology', 'virology', 'bacteriology'] },
      { code: 'MLS-1', name: 'Locomotor Module', cp: 12, marks: 240, keywords: ['locomotor', 'mls', 'loco', 'musculoskeletal', 'ortho', 'orthopedics', 'bone', 'bones', 'joint', 'joints', 'muscle', 'muscles', 'skeletal'] },
      { code: 'BLS-HE-1', name: 'Basic Life Support + History Taking & Clinical Examination', cp: 1.5, marks: 30, keywords: ['bls', 'history', 'examination', 'clinical examination', 'life support', 'bls-he', 'history taking', 'cardiopulmonary resuscitation', 'cpr'] },
      { code: 'As chosen', name: 'Student Selected Component/Elective', cp: 3, marks: null, keywords: ['elective', 'sse', 'student selected component'] },
    ],
  },
  2: {
    1: [
      { code: 'MBL-2', name: 'Blood & Lymphatic System Module', cp: 7.5, marks: 150, keywords: ['blood', 'lymphatic', 'mbl', 'lymph', 'hematology', 'heme', 'anemia', 'leukemia', 'coagulation', 'platelets', 'erythrocytes', 'spleen'] },
      { code: 'MRS-2', name: 'Respiratory System Module', cp: 8.5, marks: 170, keywords: ['respiratory', 'respi', 'mrs', 'lung', 'lungs', 'respiration', 'pulmonary', 'pleura', 'ventilation'] },
      { code: 'MCVS-2', name: 'Cardiovascular System Module', cp: 11, marks: 220, keywords: ['cardio', 'cvs', 'mcvs', 'cardiovascular', 'heart', 'cardiac', 'blood vessels', 'artery', 'vein', 'circulation'] },
    ],
    2: [
      { code: 'MCNS-2', name: 'Central Nervous System Module', cp: 13, marks: 260, keywords: ['cns', 'central nervous', 'mcns', 'neuro', 'neurology', 'brain', 'spinal cord', 'cerebrum', 'cerebellum', 'sensory', 'motor', 'nerves'] },
      { code: 'MSS-2', name: 'Special Senses Module', cp: 4, marks: 80, keywords: ['special senses', 'senses', 'mss', 'eye', 'ear', 'ophthalmology', 'ent', 'otorhinolaryngology', 'vision', 'hearing', 'smell', 'taste', 'olfaction', 'olfactory', 'orbit', 'retina', 'cochlea', 'vestibular', 'glaucoma', 'visual cycle'] },
      { code: 'MEM-2', name: 'Endocrine System & Metabolism Module', cp: 5.5, marks: 110, keywords: ['endocrine', 'metabolism', 'mem', 'hormone', 'hormones', 'pituitary', 'thyroid', 'adrenal', 'pancreas', 'diabetes'] },
      { code: 'P3-2', name: 'Behavioral science', cp: 1.5, marks: 30, keywords: ['behavioral', 'science', 'psychology', 'psychiatry', 'behavioral science'] },
      { code: 'R-2', name: 'Fundamentals of Research', cp: 3, marks: 60, keywords: ['research', 'fundamentals', 'research methodology', 'biostatistics', 'fundamentals of research'] },
    ],
  },
  3: {
    1: [
      { code: 'MGL-3', name: 'GIT & Liver Module', cp: 13, marks: 260, keywords: ['git', 'liver', 'mgl', 'gastrointestinal', 'gastro', 'stomach', 'intestine', 'colon', 'esophagus', 'digestion', 'gallbladder', 'hepatic'] },
      { code: 'MUG-3', name: 'Urogenital System Module', cp: 10, marks: 200, keywords: ['urogenital', 'renal', 'mug', 'urinary', 'kidney', 'kidneys', 'nephron', 'bladder', 'genital', 'reproductive', 'testis', 'ovary', 'uterus'] },
      { code: 'P4-3', name: 'Medical Ethics', cp: 1.5, marks: 30, keywords: ['ethics', 'medical ethics', 'bioethics', 'ethical'] },
      { code: 'R-3', name: 'Scientific Research', cp: 1.5, marks: 30, keywords: ['research', 'scientific', 'scientific research', 'methodology'] },
    ],
    2: [
      { code: 'CEO-3', name: 'Community, Environmental and Occupational Medicine', cp: 6, marks: 120, keywords: ['community', 'environmental', 'occupational', 'ceo', 'public health', 'preventive', 'epidemiology', 'hygiene', 'community medicine'] },
      { code: 'FT-3', name: 'Forensic Medicine and Clinical Toxicology', cp: 7.5, marks: 150, keywords: ['forensic', 'toxicology', 'ft', 'toxic', 'tox', 'poison', 'poisons', 'postmortem', 'autopsy', 'forensic medicine'] },
      { code: 'ORL-3', name: 'Otorhinolaryngology', cp: 7, marks: 140, keywords: ['ent', 'orl', 'otorhinolaryngology', 'ear nose throat', 'larynx', 'pharynx', 'otology', 'rhinology'] },
      { code: 'MED1-3', name: 'Foundation of Internal Medicine', cp: 3, marks: 60, keywords: ['internal medicine', 'med1', 'medicine', 'foundation medicine', 'clinical skills', 'semiology'] },
      { code: 'P6-3', name: 'Leadership skills & Management skills', cp: 1.5, marks: 30, keywords: ['leadership', 'management', 'leadership skills', 'management skills'] },
      { code: 'P5-3', name: 'Doctor-Patient Communication', cp: 1.5, marks: 30, keywords: ['communication', 'doctor', 'patient', 'doctor-patient', 'interpersonal'] },
    ],
  },
  4: {
    1: [
      { code: 'MED2-4', name: 'General and Special Internal Medicine 1', cp: 19.5, marks: 390, keywords: ['internal medicine', 'med2', 'medicine', 'cardiology med', 'chest med', 'gastroenterology med', 'nephrology med'] },
      { code: 'FAM-4', name: 'Family Medicine', cp: 3, marks: 60, keywords: ['family medicine', 'fam', 'primary care', 'gp'] },
      { code: 'P7-4', name: 'Communication within a Medical Team', cp: 1.5, marks: 30, keywords: ['communication', 'team', 'interprofessional', 'medical team'] },
    ],
    2: [
      { code: 'MED3-4', name: 'General and Special Internal Medicine 2', cp: 19.5, marks: 390, keywords: ['internal medicine', 'med3', 'medicine', 'neurology med', 'endocrinology med', 'hematology med', 'rheumatology med', 'geriatrics', 'psychiatry med'] },
      { code: 'PED-4', name: 'Pediatrics', cp: 21, marks: 420, keywords: ['pediatrics', 'peds', 'ped', 'child health', 'neonatology', 'pediatric'] },
    ]
  },
  5: {
    1: [
      { code: 'OO-5', name: 'Ophthalmology', cp: 7, marks: 140, keywords: ['ophthalmology', 'eye', 'oo', 'cornea', 'retina', 'cataract', 'glaucoma', 'refractive'] },
      { code: 'SUR1-5', name: 'General and Special Surgery 1', cp: 18, marks: 360, keywords: ['surgery', 'sur1', 'general surgery', 'abdominal surgery', 'breast surgery', 'endocrine surgery'] },
      { code: 'EM1-5', name: 'Emergency Medicine and Trauma 1', cp: 3, marks: 60, keywords: ['emergency', 'em1', 'trauma', 'emergency medicine', 'cpr', 'first aid', 'shock'] },
    ],
    2: [
      { code: 'SUR2-5', name: 'General and Special Surgery 2', cp: 18, marks: 360, keywords: ['surgery', 'sur2', 'general surgery', 'orthopedic surgery', 'neurosurgery', 'urology', 'cardiothoracic surgery', 'plastic surgery'] },
      { code: 'EM2-5', name: 'Emergency Medicine and Trauma 2', cp: 3, marks: 60, keywords: ['emergency', 'em2', 'trauma', 'emergency medicine', 'toxicology emergency', 'resuscitation'] },
      { code: 'OG-5', name: 'Obstetrics and Gynecology', cp: 21, marks: 420, keywords: ['obstetrics', 'gynecology', 'obgyn', 'og', 'pregnancy', 'labor', 'antenatal', 'contraception', 'menopause'] },
    ]
  }
};

/** Resolves the academic year (1-5) for a given module code or fallback route year. */
export function getModuleAcademicYear(moduleCode?: string | null, fallbackYear?: number | null): number | null {
  if (fallbackYear && Number.isInteger(fallbackYear) && fallbackYear >= 1 && fallbackYear <= 5) {
    return fallbackYear;
  }
  if (!moduleCode) return null;
  const match = moduleCode.match(/-([1-5])$/);
  if (match) {
    return Number(match[1]);
  }
  const normalized = moduleCode.toLowerCase();
  for (const [yearStr, semesters] of Object.entries(SYLLABUS_MODULES)) {
    for (const modules of Object.values(semesters)) {
      if (modules.some(m => m.code.toLowerCase() === normalized)) {
        const y = Number(yearStr);
        if (y >= 1 && y <= 5) return y;
      }
    }
  }
  return null;
}

// ── Dynamic Loader ─────────────────────────────────────────────────────────────

interface LoadedDatabases {
  mcqRaw: unknown | null;
  essayRaw: unknown | null;
  v2Raw?: V2RawData | null;
}

export const moduleDatabases: Record<string, LoadedDatabases> = {};

function assertUniqueQuestionIds(rawData: V2RawData, filename: string): void {
  const ids = new Set<string>();
  if (!rawData.chapters) return;
  for (const chapter of rawData.chapters) {
    if (!chapter.subjects) continue;
    for (const subject of chapter.subjects) {
      if (!subject.questions) continue;
      for (const question of subject.questions) {
        if (ids.has(String(question.id))) {
          throw new Error(`Duplicate question id: ${question.id} in ${filename}`);
        }
        ids.add(String(question.id));
      }
    }
  }
}

function cleanCircledC(str: string): string {
  if (!str) return '';
  return str.replace(/©/g, '(c)').replace(/Ⓒ/g, '(c)').replace(/ⓒ/g, '(c)');
}

function transformV2Question(q: V2RawQuestion, subjectColor: SubjectColor, moduleCode: string): Question {
  const explanation = moduleCode === 'MUG-3' ? urogenitalExplanation : (value: string) => value;
  const base = {
    id: q.id,
    contentVersion: q.contentVersion,
    type: q.type,
    text: cleanQuestionStem(cleanCircledC(q.text || q.question || '')),
    lecture: q.lecture ?? 1,
    subjectColor,
    options: q.options ? q.options.map(cleanCircledC) : undefined,
    correctIndex: q.correctIndex,
    pairs: q.pairs,
    modelAnswer: q.modelAnswer ? cleanCircledC(q.modelAnswer) : undefined,
    explanation: explanation(cleanCircledC(q.explanation || '')),
    keyConcept: q.keyConcept ? cleanCircledC(q.keyConcept) : undefined,
    subQuestions: q.subQuestions ? q.subQuestions.map((sq) => ({
      id: sq.id,
      type: sq.type,
      text: cleanQuestionStem(cleanCircledC(sq.text || sq.question || '')),
      options: sq.options ? sq.options.map(cleanCircledC) : undefined,
      correctIndex: sq.correctIndex,
      modelAnswer: sq.modelAnswer ? cleanCircledC(sq.modelAnswer) : undefined,
      explanation: explanation(cleanCircledC(sq.explanation || '')),
      keyConcept: sq.keyConcept ? cleanCircledC(sq.keyConcept) : undefined
    })) : undefined,
    blanks: q.blanks,
    acceptedAnswers: q.acceptedAnswers,
    difficulty: q.difficulty,
    bloomLevel: q.bloomLevel,
    tags: q.tags,
    estimatedTimeSeconds: q.estimatedTimeSeconds,
    media: q.media,
    imageUrl: q.imageUrl || q.media?.imageUrl,
    avgCorrectRate: q.avgCorrectRate,
    totalAttempts: q.totalAttempts,
    discriminationIndex: q.discriminationIndex,
  };
  return {
    ...base,
    difficulty: assignDefaultDifficulty(base),
    bloomLevel: assignDefaultBloomLevel(base),
  };
}

// Helper to inspect JSON content structure and auto-detect database type
function detectDbTypeOfJson(rawData: unknown): 'mcq' | 'essay' {
  if (!rawData || typeof rawData !== 'object') return 'mcq';
  const obj = rawData as Record<string, unknown>;
  let hasMcqFeatures = false;
  let hasEssayFeatures = false;

  const chaptersList = (obj?.chapters || []) as Array<Record<string, unknown>>;
  for (const ch of chaptersList) {
    const topics = (ch.topics || []) as Array<Record<string, unknown>>;
    for (const tp of topics) {
      const questions = (tp.questions || []) as Array<Record<string, unknown>>;
      for (const q of questions) {
        const qObj = q as Record<string, unknown>;
        const options = qObj.options as string[] | undefined;
        if (options && options.length > 0) {
          hasMcqFeatures = true;
        }
        const qType = qObj.type as string | undefined;
        if (
          qObj.correctAnswer !== undefined ||
          qType === 'mcq' ||
          qType === 'truefalse' ||
          qType === 'matching' ||
          qType === 'fillblank'
        ) {
          hasMcqFeatures = true;
        }
        if (qObj.modelAnswer || qType === 'essay') {
          hasEssayFeatures = true;
        }
      }
    }
  }

  if (hasMcqFeatures && !hasEssayFeatures) {
    return 'mcq';
  }
  if (hasEssayFeatures && !hasMcqFeatures) {
    return 'essay';
  }
  return 'mcq'; // fallback default
}

interface BankManifest {year:number;semester:number;paths:string[];mcqCount:number;essayCount:number;totalCount:number;revision:string;bytes:number}
export const bankManifest=manifestJson as Record<string,BankManifest>;
const sourceContentVersions=new Map<string,string>();
const learningSourceBanks=new Map<string,LearningRawBank>();
const learningVersionCache=new Map<string,{revision:number;promise:Promise<Map<string,string>>}>();
let latestPublishedEdits:unknown[]=[];
let overlayQueue:Promise<unknown>=Promise.resolve();
function serializeOverlay<T>(operation:()=>Promise<T>):Promise<T>{const next=overlayQueue.then(operation);overlayQueue=next.catch(()=>undefined);return next;}
let correctionsPromise:Promise<void>|null=null;

async function loadModuleFiles(paths:string[]): Promise<void> {
  const loadedFiles = await Promise.all(paths.map(async path => { const loader=globbedFiles[path];if(!loader)throw new Error('Question bank file missing.');return [path,await loader()] as const; }));
  const staged:Record<string,LoadedDatabases>={};
  for (const [path,fileModule] of loadedFiles) {
    const rawData = (fileModule as Record<string, unknown>).default ?? fileModule;

  if (rawData && typeof rawData === 'object' && 'schemaVersion' in rawData) {
    const v2Data = rawData as V2RawData;
    const sv = v2Data.schemaVersion;
    if (sv !== 1) {
      console.warn(`Unexpected schema version ${sv} in ${path}`);
    }
    if (v2Data.meta && v2Data.meta.moduleCode) {
      const code = v2Data.meta.moduleCode;
      if (!staged[code]) {
        staged[code] = { mcqRaw: null, essayRaw: null };
      }
      assertUniqueQuestionIds(v2Data, path);
      learningSourceBanks.set(code,captureLearningSourceBank(v2Data as unknown as LearningRawBank));
      staged[code].v2Raw = v2Data;
    } else {
      console.warn(`Missing meta or moduleCode in v2 JSON: ${path}`);
    }
  } else {
    const pathParts = path.split('/');
    const filename = pathParts[pathParts.length - 1].toLowerCase();

    let matchedModule: ModuleInfo | null = null;

    // 1. Try exact module code match (case-insensitive, stripping hyphens/underscores)
    const filenameClean = filename.replace(/[-_]/g, '');
    for (const year of Object.keys(SYLLABUS_MODULES)) {
      const yNum = parseInt(year);
      for (const sem of Object.keys(SYLLABUS_MODULES[yNum])) {
        const sNum = parseInt(sem);
        for (const mod of SYLLABUS_MODULES[yNum][sNum]) {
          const codeLower = mod.code.toLowerCase();
          const codeClean = codeLower.replace(/[-_]/g, '');
          if (filename.includes(codeLower) || filenameClean.includes(codeClean)) {
            matchedModule = mod;
            break;
          }
        }
        if (matchedModule) break;
      }
      if (matchedModule) break;
    }

    // 2. If no code match, search by keywords
    if (!matchedModule) {
      for (const year of Object.keys(SYLLABUS_MODULES)) {
        const yNum = parseInt(year);
        for (const sem of Object.keys(SYLLABUS_MODULES[yNum])) {
          const sNum = parseInt(sem);
          for (const mod of SYLLABUS_MODULES[yNum][sNum]) {
            if (mod.keywords.some((kw) => filename.includes(kw.toLowerCase()))) {
              matchedModule = mod;
              break;
            }
          }
          if (matchedModule) break;
        }
        if (matchedModule) break;
      }
    }

    if (!matchedModule) {
      continue;
    }

    const code = matchedModule.code;
    if (!staged[code]) {
      staged[code] = { mcqRaw: null, essayRaw: null };
    }

    // Determine whether it's MCQ or Essay
    let isEssay =
      filename.includes('essay') ||
      filename.includes('written') ||
      filename.includes('short') ||
      filename.includes('paper');
    if (!isEssay) {
      const filenameBasedMcq =
        filename.includes('mcq') ||
        filename.includes('practice') ||
        filename.includes('exam');
      if (!filenameBasedMcq) {
        const detectedType = detectDbTypeOfJson(rawData);
        isEssay = detectedType === 'essay';
      }
    }

    if (isEssay) {
      staged[code].essayRaw = rawData;
    } else {
      staged[code].mcqRaw = rawData;
    }
  }
}
  await Promise.all(Object.entries(staged).flatMap(([code,db])=>(db.v2Raw?.chapters??[]).flatMap(c=>(c.subjects??[]).flatMap(s=>s.questions.map(async q=>{const revision=await contentRevision(q as unknown as Record<string,unknown>);sourceContentVersions.set(code+':'+q.id,revision);})))));
  await serializeOverlay(async()=>{await applyPublishedEdits(staged,latestPublishedEdits,correctionSourceVersions);Object.assign(moduleDatabases,staged);});
  correctionRevision++;
  window.dispatchEvent(new Event('asu-corrections-status'));
}

const correctionSourceVersions = new Map<string,string>();
export let correctionRevision = 0;
export let correctionStatus: 'loading'|'ready'|'unavailable' = 'loading';
export async function refreshQuestionCorrections() {
  if(import.meta.env.MODE === 'test') { correctionStatus='ready'; return; }
  try {
    const response=await fetch('/api/question-bank?action=published',{signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw new Error('Corrections unavailable');
    const data=await response.json();if(!Array.isArray(data.edits))throw new Error('Invalid corrections');
    await serializeOverlay(async()=>{latestPublishedEdits=data.edits;await applyPublishedEdits(moduleDatabases,data.edits,correctionSourceVersions);});correctionRevision++;correctionStatus='ready';
  }catch { correctionStatus='unavailable'; }
  window.dispatchEvent(new Event('asu-corrections-status'));
}

const bankLoader=createResourceLoader(async code=>{const bank=bankManifest[code];if(!bank)return;await loadModuleFiles(bank.paths);});
export const isModuleDataLoaded=(code:string)=>Boolean(moduleDatabases[code.toUpperCase()]);
export async function ensureModuleDataLoaded(code:string):Promise<void>{await bankLoader.ensure(code.toUpperCase());}
/** Lazy, chapter-scoped full-canonical hashes matching server/learning-bank. */
export async function getLearningQuestionVersions(moduleCode:string,chapterId:number):Promise<Map<string,string>>{
 const code=moduleCode.toUpperCase();
 await ensureModuleDataLoaded(code);
 await overlayQueue;
 const revision=correctionRevision,key=code+':'+chapterId;
 let cached=learningVersionCache.get(key);
 if(!cached||cached.revision!==revision){
  const source=learningSourceBanks.get(code);
  const promise=source?resolveLearningQuestionVersions(source,code,chapterId,latestPublishedEdits):Promise.resolve(new Map<string,string>());
  cached={revision,promise};learningVersionCache.set(key,cached);
  promise.catch(()=>{if(learningVersionCache.get(key)===cached)learningVersionCache.delete(key);});
 }
 const versions=await cached.promise;
 if(correctionRevision!==revision)return getLearningQuestionVersions(code,chapterId);
 return new Map(versions);
}
export async function ensureYearDataLoaded(year:number):Promise<void>{await Promise.all(Object.entries(bankManifest).filter(([,b])=>b.year===year).map(([code])=>ensureModuleDataLoaded(code)));}
/** Kept for validators and explicit all-year search; home never calls this. */
export async function ensureDataLoaded():Promise<void>{await Promise.all(Object.keys(bankManifest).map(ensureModuleDataLoaded));}
export function startCorrectionsRefresh(){if(!correctionsPromise)correctionsPromise=refreshQuestionCorrections().finally(()=>{correctionsPromise=null;});return correctionsPromise;}

// ── Builders ───────────────────────────────────────────────────────────────────

function buildChapter(
  raw: RawChapter,
  meta: (typeof CHAPTER_META)[number],
  idOffset: number
): ChapterData {
  const subjectMap = new Map<SubjectColor, Question[]>();

  for (const topicData of raw.topics) {
    const color = topicToColor(topicData.topic);
    if (!subjectMap.has(color)) subjectMap.set(color, []);
    subjectMap
      .get(color)!
      .push(...topicData.questions.map((q) => transformQuestion(q, color, idOffset)));
  }

  const subjects: SubjectData[] = SUBJECT_ORDER.filter((c) =>
    subjectMap.has(c)
  ).map((color) => ({
    id: color,
    name: colorToName[color],
    iconName: colorToIcon[color],
    lectures: '',
    lectureCount: 1,
    questions: subjectMap.get(color)!,
  }));

  return {
    id: meta.id,
    title: raw.chapterTitle,
    subtitle: meta.subtitle,
    emoji: meta.emoji,
    page: meta.page,
    lectureRange: meta.lectureRange,
    accentColor: meta.accentColor,
    subjects,
  };
}

function mergeChapters(
  chapterMcq: RawChapter,
  chapterEssay: RawChapter,
  meta: (typeof CHAPTER_META)[number]
): ChapterData {
  const subjectMap = new Map<SubjectColor, Question[]>();

  for (const topicData of chapterMcq.topics) {
    const color = topicToColor(topicData.topic);
    if (!subjectMap.has(color)) subjectMap.set(color, []);
    subjectMap
      .get(color)!
      .push(...topicData.questions.map((q) => transformQuestion(q, color, 0)));
  }

  for (const topicData of chapterEssay.topics) {
    const color = topicToColor(topicData.topic);
    if (!subjectMap.has(color)) subjectMap.set(color, []);
    subjectMap
      .get(color)!
      .push(...topicData.questions.map((q) => transformQuestion(q, color, 10000)));
  }

  const subjects: SubjectData[] = SUBJECT_ORDER.filter((c) =>
    subjectMap.has(c)
  ).map((color) => ({
    id: color,
    name: colorToName[color],
    iconName: colorToIcon[color],
    lectures: '',
    lectureCount: 1,
    questions: subjectMap.get(color)!,
  }));

  return {
    id: meta.id,
    title: chapterEssay.chapterTitle,
    subtitle: meta.subtitle,
    emoji: meta.emoji,
    page: meta.page,
    lectureRange: meta.lectureRange,
    accentColor: meta.accentColor,
    subjects,
  };
}

// ── Query Interfaces for the UI ────────────────────────────────────────────────

export function isModuleActive(moduleCode: string): boolean {
  const counts = getModuleQuestionCounts(moduleCode);
  return counts.totalCount > 0;
}

export interface ModuleQuestionCounts {
  mcqCount: number;
  essayCount: number;
  totalCount: number;
  practicalCount?: number;
}

export function getModuleQuestionCounts(moduleCode: string): ModuleQuestionCounts {
  const pCount = moduleCode === 'MGL-3'
    ? (mgl3PracticalChapters.length > 0
        ? (mgl3PracticalChapters as any[]).reduce((acc, ch) => acc + (ch.subjects || []).reduce((sAcc: number, s: any) => sAcc + (s.questions || []).length, 0), 0)
        : 826)
    : 0;
  const attachPractical = (res: ModuleQuestionCounts) => {
    if (pCount > 0) {
      Object.defineProperty(res, 'practicalCount', {
        value: pCount,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    }
    return res;
  };

  const db = moduleDatabases[moduleCode];
  if (!db) {
    const bank = bankManifest[moduleCode];
    return attachPractical({
      mcqCount: bank?.mcqCount ?? 0,
      essayCount: bank?.essayCount ?? 0,
      totalCount: bank?.totalCount ?? 0,
    });
  }
  let mcqCount = 0;
  let essayCount = 0;

  if (db?.v2Raw) {
    db.v2Raw.chapters?.forEach((ch: V2RawChapter) => {
      if (ch.bankSection !== 'practical') {
        ch.subjects?.forEach((subj: V2RawSubject) => {
          subj.questions?.forEach((q: V2RawQuestion) => {
            if (q.type === 'essay' || q.type === 'case' || q.type === 'casestudy') {
              essayCount++;
            } else {
              mcqCount++;
            }
          });
        });
      }
    });
    return attachPractical({
      mcqCount,
      essayCount,
      totalCount: mcqCount + essayCount,
    });
  }

  if (db?.mcqRaw) {
    const mcqData = db.mcqRaw as { totalQuestions?: number; chapters?: RawChapter[] };
    mcqCount = mcqData.totalQuestions || 0;
    if (mcqCount === 0 && mcqData.chapters) {
      mcqData.chapters.forEach((ch: RawChapter) => {
        ch.topics?.forEach((tp: RawTopic) => {
          mcqCount += tp.questions?.length || 0;
        });
      });
    }
  }

  if (db?.essayRaw) {
    const essayData = db.essayRaw as { totalQuestions?: number; chapters?: RawChapter[] };
    essayCount = essayData.totalQuestions || 0;
    if (essayCount === 0 && essayData.chapters) {
      essayData.chapters.forEach((ch: RawChapter) => {
        ch.topics?.forEach((tp: RawTopic) => {
          essayCount += tp.questions?.length || 0;
        });
      });
    }
  }

  return attachPractical({ mcqCount, essayCount, totalCount: mcqCount + essayCount });
}

function buildChaptersForModuleAndMode(
  moduleCode: string,
  mode: 'mcq' | 'essay' | 'mixed' | 'practical'
): ChapterData[] {
  if (mode === 'practical') {
    if (moduleCode === 'MGL-3') {
      return (mgl3PracticalChapters as unknown as ChapterData[]).map(ch => ({
        ...ch,
        accentColor: ch.accentColor || ch.subjects[0]?.id || 'histology'
      }));
    }
    return [];
  }

  const db = moduleDatabases[moduleCode];
  if (!db) return [];

  if (db.v2Raw) {
    let chaptersList = (db.v2Raw.chapters || []).filter((ch: V2RawChapter) => ch.bankSection !== 'practical');
    const toSubjectColor = (subject: V2RawSubject): SubjectColor => {
      const name = (subject.name || '').toLowerCase();
      if (name.includes('anatomy')) return 'anatomy';
      if (name.includes('histology')) return 'histology';
      if (name.includes('physiology')) return 'physiology';
      if (name.includes('biochem')) return 'biochem';
      if (name.includes('micro')) return 'microbiology';
      if (name.includes('pathology')) return 'pathology';
      if (name.includes('pharma') || name.includes('pharmacology')) return 'pharma';
      if (
        name.includes('clinical') ||
        name.includes('case') ||
        name.includes('casestudy')
      ) {
        return 'clinical';
      }
      if (name.includes('parasit')) return 'parasitology';
      if (name.includes('psych')) return 'psychiatry';
      if (name.includes('ophthalm')) return 'ophthalmology';
      if (name.includes('ent') || name.includes('ear') || name.includes('nose') || name.includes('throat')) return 'ent';
      return 'physiology';
    };
    const normalize = (subject: V2RawSubject): V2RawSubject => ({
      ...subject,
      id: toSubjectColor(subject),
    });

    return chaptersList.map((ch: V2RawChapter) => {
      const normalizedChapter = {
        ...ch,
        subjects: (ch.subjects || []).map((subject) => normalize(subject)),
      };
      const subjects: SubjectData[] = (normalizedChapter.subjects || [])
        .map((subj: V2RawSubject) => {
          const subjectColor = toSubjectColor(subj);
          const questions = (subj.questions || [])
            .filter((q: V2RawQuestion) => {
              if (mode === 'mcq') {
                return q.type !== 'essay' && q.type !== 'case' && q.type !== 'casestudy';
              }
              if (mode === 'essay') {
                return q.type === 'essay' || q.type === 'case' || q.type === 'casestudy';
              }
              return true;
            })
            .map((q: V2RawQuestion) => transformV2Question(q, subjectColor, moduleCode));

          return {
            id: subjectColor,
            name: subj.name,
            iconName: subj.iconName,
            lectures: subj.lectures || '',
            lectureCount: subj.lectureCount || 1,
            lectureNames: subj.lectureNames || [],
            lectureNumbers: subj.lectureNumbers,
            questions,
          };
        })
        .filter(
          (subj: SubjectData) =>
            subj.questions.length > 0 ||
            (subj.lectureNames && subj.lectureNames.length > 0)
        );

      const accentColor: SubjectColor =
        normalizedChapter.accentColor || subjects[0]?.id || 'physiology';

      return {
        id: ch.id ?? 0,
        bankSection: ch.bankSection,
        examPeriod: ch.examPeriod,
        title: ch.title || '',
        subtitle: ch.subtitle || ch.title || '',
        emoji: ch.emoji || '🧠',
        page: ch.page || 1,
        lectureRange: ch.lectureRange || '',
        accentColor,
        subjects,
      };
    });
  }

  const mcqRaw = db.mcqRaw as { chapters?: RawChapter[] } | null;
  const essayRaw = db.essayRaw as { chapters?: RawChapter[] } | null;

  if (!mcqRaw && !essayRaw) return [];

  const mcqChaptersList = mcqRaw?.chapters || [] as RawChapter[];
  const essayChaptersList = essayRaw?.chapters || [] as RawChapter[];

  const maxChapters = Math.max(mcqChaptersList.length, essayChaptersList.length);
  const resultChapters: ChapterData[] = [];

  for (let i = 0; i < maxChapters; i++) {
    const rawMcq = mcqChaptersList[i];
    const rawEssay = essayChaptersList[i];

    let meta: (typeof CHAPTER_META)[number];
    if (moduleCode === 'MEM-2' && i < CHAPTER_META.length) {
      meta = CHAPTER_META[i];
    } else {
      const title = rawEssay?.chapterTitle || rawMcq?.chapterTitle || `Chapter ${i + 1}`;
      meta = {
        id: i + 1,
        emoji: ['🧠', '🦋', '⚡', '🫀', '💉', '🫁', '🦴', '🔬', '💊', '🧬'][i % 10],
        page: (i * 40) + 1,
        subtitle: title,
        lectureRange: `Section ${i + 1}`,
        accentColor: SUBJECT_ORDER[i % SUBJECT_ORDER.length],
      };
    }

    if (mode === 'mcq' && rawMcq) {
      resultChapters.push(buildChapter(rawMcq, meta, 0));
    } else if (mode === 'essay' && rawEssay) {
      resultChapters.push(buildChapter(rawEssay, meta, 10000));
    } else if (mode === 'mixed') {
      if (rawMcq && rawEssay) {
        resultChapters.push(mergeChapters(rawMcq, rawEssay, meta));
      } else if (rawMcq) {
        resultChapters.push(buildChapter(rawMcq, meta, 0));
      } else if (rawEssay) {
        resultChapters.push(buildChapter(rawEssay, meta, 10000));
      }
    }
  }

  return resultChapters;
}

const chapterCache=new Map<string,{revision:number;chapters:ChapterData[]}>();

// Default export/fallback for backward compatibility (matches Endocrine Mixed mode)
export const chapters = getChaptersForModuleAndMode('MEM-2', 'mixed');

// Helper to satisfy TypeScript imports while maintaining textbook order (no shuffling)
export function shuffleArray<T>(array: T[]): T[] {
  return [...array];
}

export function findQuestionById(id: string | number): { question: Question; chapter: ChapterData; moduleCode: string; subjectName: string } | null {
  for (const year of Object.keys(SYLLABUS_MODULES)) {
    const semesters = SYLLABUS_MODULES[Number(year)];
    if (!semesters) continue;
    for (const modules of Object.values(semesters)) {
      for (const mod of modules) {
        if (isModuleDataLoaded(mod.code)) {
          const chs = getChaptersForModuleAndMode(mod.code, 'mixed');
          for (const chapter of chs) {
            for (const subject of chapter.subjects) {
              const q = subject.questions.find((quest) => String(quest.id) === String(id));
              if (q) {
                return { question: q, chapter, moduleCode: mod.code, subjectName: subject.name };
              }
            }
          }
        }
      }
    }
  }
  return null;
}

export function getChaptersForModuleAndMode(code:string,mode:'mcq'|'essay'|'mixed'|'practical'):ChapterData[]{
 const key=code+':'+mode;const old=chapterCache.get(key);if(old?.revision===correctionRevision && old.chapters.length > 0)return old.chapters;
 const chapters=visiblePracticeChapters(buildChaptersForModuleAndMode(code,mode));for(const c of chapters)for(const s of c.subjects)for(const q of s.questions)q.contentVersion??=sourceContentVersions.get(code+':'+q.id)??bankManifest[code]?.revision;if(chapters.length > 0){chapterCache.set(key,{revision:correctionRevision,chapters});}return chapters;
}
