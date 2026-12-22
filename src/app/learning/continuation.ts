import type { ChapterData } from "../types";
import type { QuizSessionSave } from "../hooks/useQuizSession";
function* savedPractices(account: string, storage: Storage) {
  const prefix = `asu_quiz_session:${account}:`;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const session = JSON.parse(storage.getItem(key)!) as QuizSessionSave;
      if (!session?.finished && Array.isArray(session?.questionIds) && session.questionIds.length && Number.isFinite(session.timestamp)) {
        const address = key.slice(prefix.length);
        const separator = address.indexOf(":");
        yield {
          ...session,
          chapterId: session.chapterId ?? Number(address.slice(0, separator)),
          subjectName: session.subjectName ?? address.slice(separator + 1),
        };
      }
    } catch {
      // Preserve unreadable drafts.
    }
  }
}

export function latestSavedPractice(account: string, storage: Storage) {
  let latest: QuizSessionSave | null = null;
  for (const session of savedPractices(account, storage)) {
    if (session.moduleCode && session.chapterId > 0 && session.subjectName && Number.isInteger(session.current) &&
        session.current >= 0 && session.current < session.questionIds!.length &&
        (!latest || session.timestamp > latest.timestamp)) latest = session;
  }
  return latest;
}

export function resumePracticePath(moduleCode: string, chapterId: number, subject: string, mode: QuizSessionSave["studyMode"] = "mixed") {
  const year = moduleCode.match(/^[A-Z0-9-]+-([1-5])$/)?.[1];
  if (!year) return null;
  const params = new URLSearchParams({ chapter: String(chapterId), resume: subject });
  const practiceMode = mode === "mcq" || mode === "essay" ? mode : "mixed";
  return `/year-${year}/${moduleCode.toLowerCase()}/${practiceMode}?${params}`;
}

export function findContinuation(
  account: string,
  modules: Array<{ code: string; chapters: ChapterData[] }>,
  storage: Storage,
) {
  let latest: { moduleCode: string; chapter: ChapterData; session: QuizSessionSave } | null = null;
  for (const session of savedPractices(account, storage)) {
    if (latest && latest.session.timestamp >= session.timestamp) continue;
    const matches = modules
      .filter(module => !session.moduleCode || session.moduleCode === module.code)
      .flatMap(module => module.chapters
        .filter(chapter => chapter.id === session.chapterId && continuationQuestions(chapter, session))
        .map(chapter => ({ moduleCode: module.code, chapter, session })));
    if (matches.length === 1) latest = matches[0];
  }
  return latest;
}
export function continuationQuestions(
  chapter: ChapterData,
  session: QuizSessionSave,
) {
  if (!session.questionIds?.length) return null;
  const byId = new Map(chapter.subjects.flatMap(subject => subject.questions.map(question => [String(question.id), question] as const)));
  const ordered = session.questionIds.map(id => byId.get(String(id)));
  if (
    ordered.some((q) => !q) ||
    new Set(session.questionIds.map(String)).size !== ordered.length
  )
    return null;
  const questions = ordered as import("../types").Question[];
  if (
    questions.some(
      (q, i) =>
        (q.contentVersion ?? "source") !==
        (session.questionVersions?.[i] ?? "source"),
    )
  )
    return null;
  return questions;
}
