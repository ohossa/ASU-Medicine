import type { LearningEntry } from "./contracts";
import type { Question } from "../types";
export function learningParentId(id: string, hasId: (candidate: string) => boolean): string | undefined {
  let candidate = id;
  while (candidate) {
    if (hasId(candidate)) return candidate;
    const separator = candidate.lastIndexOf("/");
    if (separator < 0) return undefined;
    candidate = candidate.slice(0, separator);
  }
  return undefined;
}

export function moduleProgress(
  moduleCode: string,
  questions: Question[],
  entries: LearningEntry[],
) {
  const ids = new Set(questions.map((q) => String(q.id)));
  const latest = new Map<string, LearningEntry>();
  const parents = new Map<string, string>();
  for (const entry of entries) {
    if (entry.moduleCode !== moduleCode) continue;
    const id = entry.questionId;
    const parent = parents.get(id) ?? learningParentId(id, candidate => ids.has(candidate));
    if (!parent) continue;
    parents.set(id, parent);
    const old = latest.get(id);
    if (!old || (Date.parse(entry.at) || 0) > (Date.parse(old.at) || 0)) latest.set(id, entry);
  }
  const valid = [...latest.values()];
  const attempted = new Set(parents.values()).size;
  const objective = valid.filter((e) => e.type !== "essay");
  const correct = objective.filter((e) => e.correct).length;
  const topics = new Map<
    string,
    { name: string; subject: string; attempted: number; correct: number }
  >();
  for (const e of objective) {
    const k = e.subject + "|" + e.topic,
      t = topics.get(k) ?? {
        name: e.topic,
        subject: e.subject,
        attempted: 0,
        correct: 0,
      };
    t.attempted++;
    if (e.correct) t.correct++;
    topics.set(k, t);
  }
  return {
    attempted,
    total: ids.size,
    everCorrect: new Set(
      objective.filter((e) => e.everCorrect).map((e) => parents.get(e.questionId)),
    ).size,
    firstCount: objective.filter((e) => typeof e.firstCorrect === "boolean")
      .length,
    firstAccuracy: objective.some((e) => typeof e.firstCorrect === "boolean")
      ? Math.round(
          (100 * objective.filter((e) => e.firstCorrect === true).length) /
            objective.filter((e) => typeof e.firstCorrect === "boolean").length,
        )
      : null,
    accuracy: objective.length
      ? Math.round((correct / objective.length) * 100)
      : null,
    weak: [...topics.values()]
      .filter((t) => t.attempted >= 5 && t.correct / t.attempted < 0.7)
      .sort((a, b) => a.correct / a.attempted - b.correct / b.attempted),
    missed: objective.filter((e) => !e.correct),
  };
}
