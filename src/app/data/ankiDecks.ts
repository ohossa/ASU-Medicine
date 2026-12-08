import { SYLLABUS_MODULES } from "../data";
import type { ModuleInfo } from "../data";

export interface AnkiDeck {
  id: string;
  moduleCode: string;
  title: string;
  part?: string | number;
  description: string;
  cardCount?: number;
  fileSize?: string;
  downloadUrl?: string;
  provider?: "github" | "gdrive" | "direct";
  isAvailable: boolean;
}

export interface FullYearAnkiDeck {
  year: number;
  title: string;
  subtitle: string;
  description: string;
  downloadUrl: string;
  provider: "gdrive" | "github" | "direct";
  isAvailable: boolean;
  tag?: string;
  fileSize?: string;
  cardCount?: number;
}

export interface SemesterAnkiDeck {
  year: number;
  semester: number;
  title: string;
  description: string;
  downloadUrl: string;
  provider: "gdrive" | "github" | "direct";
  isAvailable: boolean;
  fileSize?: string;
  cardCount?: number;
}

export interface ModuleDeckGroup {
  module: ModuleInfo;
  year: number;
  semester: number;
  decks: AnkiDeck[];
}

/**
 * Converts Google Drive share links, GitHub blob links, or direct URLs
 * into 1-tap instant download links for mobile and desktop clients.
 */
export function resolveDirectDownloadUrl(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  // 1. Google Drive Share Link conversion
  // Matches: https://drive.google.com/file/d/<FILE_ID>/view... or ?id=<FILE_ID>
  const gdriveFileMatch = trimmed.match(
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
  );
  if (gdriveFileMatch && gdriveFileMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${gdriveFileMatch[1]}`;
  }

  const gdriveIdMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc)\?.*id=([a-zA-Z0-9_-]+)/,
  );
  if (gdriveIdMatch && gdriveIdMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${gdriveIdMatch[1]}`;
  }

  // 2. GitHub Blob link conversion to raw CDN
  // Matches: https://github.com/<owner>/<repo>/blob/<branch>/<path>
  const githubBlobMatch = trimmed.match(
    /github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)/,
  );
  if (githubBlobMatch) {
    const [, owner, repo, branch, path] = githubBlobMatch;
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;
  }

  // 3. GitHub Releases or standard direct URLs are already 1-tap direct downloads
  return trimmed;
}

/**
 * Official LURO Anki WhatsApp Community Group link.
 */
export const ANKI_WHATSAPP_GROUP_URL: string =
  "https://chat.whatsapp.com/Jc9rZktSszkIf2lfzCcL94?s=cl&p=i&mlu=4&ilr=4&iam=2";

/**
 * Returns the effective Anki community URL.
 * If a custom group link has been configured, opens that link;
 * otherwise directs to Omar's WhatsApp with a prefilled community request.
 */
export function getAnkiCommunityUrl(): string {
  if (
    ANKI_WHATSAPP_GROUP_URL &&
    !ANKI_WHATSAPP_GROUP_URL.endsWith("/invite")
  ) {
    return ANKI_WHATSAPP_GROUP_URL;
  }
  return (
    "https://wa.me/201040479155?text=" +
    encodeURIComponent(
      "Hi Omar, I'd like to join the LURO / ASU Anki WhatsApp community!",
    )
  );
}

/**
 * Canonical registry of Anki decks for Ain Shams University Medical Portal.
 * You can paste either a GitHub Release URL or a Google Drive share link into downloadUrl.
 */
export const ANKI_DECKS_REGISTRY: Record<string, AnkiDeck[]> = {
  // Year 3, Semester 1: GIT & Liver Module (MGL-3)
  "MGL-3": [
    {
      id: "mgl3-part-1",
      moduleCode: "MGL-3",
      title: "GIT & Liver — Part 1",
      part: 1,
      description:
        "Upper GIT, Esophagus, Stomach, Duodenum & Peritoneal Cavity. Every card includes textbook page references.",
      cardCount: 620,
      fileSize: "28 MB",
      downloadUrl:
        "https://github.com/omarhossa/ASU-Medical-Portal/releases/download/v1.0.0-anki/GIT_Part_1.apkg",
      provider: "github",
      isAvailable: true,
    },
    {
      id: "mgl3-part-2",
      moduleCode: "MGL-3",
      title: "GIT & Liver — Part 2",
      part: 2,
      description:
        "Small & Large Intestine, Hepatobiliary System, Pancreas & Clinical Pathology. Loaded with high-yield lecture figures.",
      cardCount: 740,
      fileSize: "34 MB",
      downloadUrl:
        "https://github.com/omarhossa/ASU-Medical-Portal/releases/download/v1.0.0-anki/GIT_Part_2.apkg",
      provider: "github",
      isAvailable: true,
    },
  ],
};

/**
 * Full Academic Year Anki Decks (All Modules in a single consolidated package)
 */
export const FULL_YEAR_DECKS_REGISTRY: Record<number, FullYearAnkiDeck> = {
  1: {
    year: 1,
    title: "Year 1 Complete Flashcards Bundle",
    subtitle: "All Year 1 Modules Included (Semesters 1 & 2)",
    description:
      "All Year 1 foundational modules in a single organized Anki deck tree (Anatomy, Histology, Physiology, Biochemistry, Immunology, Genetics, Pathology, Pharmacology, Infection, and Locomotor). Packed with high-yield textbook figures and lecture slides.",
    downloadUrl:
      "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Year.1.Anki.apkg",
    provider: "github",
    isAvailable: true,
    tag: "Whole Year Bundle",
    cardCount: 10191,
    fileSize: "8.7 MB",
  },
  2: {
    year: 2,
    title: "Year 2 Complete Flashcards Bundle",
    subtitle: "All Year 2 Modules Included (Semesters 1 & 2)",
    description:
      "Complete integrated system flashcards for Year 2 (Blood & Lymphatic, Respiratory, Cardiovascular, Central Nervous System, Special Senses, Endocrine, and Behavioural Sciences). Features clinical pathology, anatomical diagrams, histology micrographs, and lecture highlights.",
    downloadUrl:
      "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Year.2.apkg",
    provider: "github",
    isAvailable: true,
    tag: "Whole Year Bundle",
    cardCount: 17405,
    fileSize: "490 MB",
  },
};

/**
 * Per-Semester Consolidated Anki Decks (Year 1 & Year 2)
 */
export const SEMESTER_DECKS_REGISTRY: Record<number, Record<number, SemesterAnkiDeck>> = {
  1: {
    1: {
      year: 1,
      semester: 1,
      title: "Year 1 · Semester 1 Flashcards",
      description:
        "Anatomy, Histology, Physiology, Biochemistry, Immunology & Medical Genetics.",
      downloadUrl:
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y1.Semester.1.apkg",
      provider: "github",
      isAvailable: true,
      cardCount: 4866,
      fileSize: "7.5 MB",
    },
    2: {
      year: 1,
      semester: 2,
      title: "Year 1 · Semester 2 Flashcards",
      description:
        "Locomotor, General Pathology, Infection & Clinical Pharmacology.",
      downloadUrl:
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y1.Semester.2.apkg",
      provider: "github",
      isAvailable: true,
      cardCount: 5325,
      fileSize: "1.3 MB",
    },
  },
  2: {
    1: {
      year: 2,
      semester: 1,
      title: "Year 2 · Semester 1 Flashcards",
      description:
        "Blood & Lymphatic System, Respiratory System & Cardiovascular System.",
      downloadUrl:
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y2.Semester.1.apkg",
      provider: "github",
      isAvailable: true,
      cardCount: 9667,
      fileSize: "95 MB",
    },
    2: {
      year: 2,
      semester: 2,
      title: "Year 2 · Semester 2 Flashcards",
      description:
        "Central Nervous System, Special Senses, Endocrine & Behavioural Sciences.",
      downloadUrl:
        "https://github.com/ohossa/ASU-Medicine/releases/download/v1.0.0-anki/Y2.Semester.2.apkg",
      provider: "github",
      isAvailable: true,
      cardCount: 7738,
      fileSize: "395 MB",
    },
  },
};

export function getFullYearDeck(year: number): FullYearAnkiDeck | undefined {
  return FULL_YEAR_DECKS_REGISTRY[year];
}

export function getSemesterDeck(
  year: number,
  semester: number,
): SemesterAnkiDeck | undefined {
  return SEMESTER_DECKS_REGISTRY[year]?.[semester];
}

export function getYearSemesterDecks(year: number): SemesterAnkiDeck[] {
  const map = SEMESTER_DECKS_REGISTRY[year];
  if (!map) return [];
  return Object.values(map).sort((a, b) => a.semester - b.semester);
}

/**
 * Returns all module deck groups for a given academic year and semester.
 */
export function getModuleDeckGroups(
  year: number,
  semester: number,
): ModuleDeckGroup[] {
  const semesterModules = SYLLABUS_MODULES[year]?.[semester] || [];

  return semesterModules.map((mod) => {
    const decks = ANKI_DECKS_REGISTRY[mod.code] || [
      {
        id: `${mod.code.toLowerCase()}-deck-pending`,
        moduleCode: mod.code,
        title: `${mod.name} Flashcards`,
        description:
          "High-yield spaced repetition cards in preparation.",
        isAvailable: false,
      },
    ];

    return {
      module: mod,
      year,
      semester,
      decks,
    };
  });
}

/**
 * Get total count of available Anki decks across the entire portal.
 */
export function getTotalAvailableDecksCount(): number {
  const fullYearCount = Object.values(FULL_YEAR_DECKS_REGISTRY).filter((d) => d.isAvailable).length;
  const semesterCount = Object.values(SEMESTER_DECKS_REGISTRY).reduce(
    (acc, semMap) => acc + Object.values(semMap).filter((d) => d.isAvailable).length,
    0,
  );
  const moduleDecksCount = Object.values(ANKI_DECKS_REGISTRY).reduce(
    (acc, decks) => acc + decks.filter((d) => d.isAvailable).length,
    0,
  );
  return fullYearCount + semesterCount + moduleDecksCount;
}
