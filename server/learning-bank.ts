import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { editStore } from "./question-edit-store.js";
import { applyPublishedEdits } from "../src/app/lib/publishedEdits.js";
import type { QuestionSnapshot } from "../src/app/reports/contracts.js";
/** Load once per batch, applying the same version guards as the public question bank. */
export async function learningBank(
  moduleCode: string,
): Promise<Map<string, QuestionSnapshot>> {
  const result = new Map<string, QuestionSnapshot>();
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
    await applyPublishedEdits({ [moduleCode]: { v2Raw: bank } }, edits, undefined, false);
    for (const ch of bank.chapters ?? [])
      for (const s of ch.subjects ?? []) {
        for (const q of s.questions ?? []) {
          const id = String(q.id);
          if (result.has(id))
            throw new Error("Duplicate canonical question ID.");
          result.set(id, {
            moduleCode,
            chapterId: ch.id,
            chapterTitle: ch.title,
            subjectName: s.name,
            topicName: s.lectureNames?.[(q.lecture ?? 1) - 1],
            version: createHash("sha256")
              .update(JSON.stringify(q))
              .digest("hex"),
            question: q,
          });
        }
      }
  }
  return result;
}
