import { lectureName } from '../shared/lecture.js';
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { editStore } from "./question-edit-store.js";
import { applyPublishedEdits } from "../src/app/lib/publishedEdits.js";
import { assessmentContent } from "../src/app/loading/contentRevision.js";
import type { QuestionSnapshot } from "../src/app/reports/contracts.js";
export type LearningQuestionSnapshot = QuestionSnapshot & { assessmentVersion?: string };

/** Load once per batch, applying the same version guards as the public question bank. */
export async function learningBank(
  moduleCode: string,
): Promise<Map<string, LearningQuestionSnapshot>> {
  const result = new Map<string, LearningQuestionSnapshot>();
  const edits = await editStore.list(moduleCode);
  for (const semester of [1, 2]) {
    let bank;
    try {
      bank = JSON.parse(
        await readFile(
          join(
            process.cwd(),
            "src/imports",
            `year-${moduleCode.slice(-1)}`,
            `semester-${semester}`,
            moduleCode + ".json",
          ),
          "utf8",
        ),
      );
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw e;
    }
    if (bank.comingSoon || bank.meta?.moduleCode !== moduleCode) continue;
    const baseline = new WeakSet<object>();
    for (const chapter of bank.chapters ?? []) for (const subject of chapter.subjects ?? []) {
      for (const question of subject.questions ?? []) baseline.add(question);
    }
    await applyPublishedEdits({ [moduleCode]: { v2Raw: bank } }, edits, undefined, false);
    for (const ch of bank.chapters ?? [])
      for (const s of ch.subjects ?? []) {
        for (const q of s.questions ?? []) {
          const id = String(q.id);
          if (result.has(id))
            throw new Error("Duplicate canonical question ID.");
          const version = createHash("sha256").update(JSON.stringify(q)).digest("hex");
          const assessmentVersion = !baseline.has(q) ? version : q.contentVersion ??
            createHash("sha256").update(JSON.stringify(assessmentContent(q))).digest("hex");
          result.set(id, {
            moduleCode,
            chapterId: ch.id,
            chapterTitle: ch.title,
            subjectName: s.name,
            topicName: lectureName(s, q.lecture ?? 1),
            version,
            assessmentVersion,
            question: q,
          });
        }
      }
  }
  return result;
}
