import { it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
const mocks = vi.hoisted(() => ({ list: vi.fn(async (_code: string): Promise<object[]> => []) }));
vi.mock("../../../server/question-edit-store", () => ({
  editStore: { list: mocks.list },
}));
import { learningBank } from "../../../server/learning-bank";
it("resolves actual GIT canonical IDs, chapters and all true/false keys without client metadata", async () => {
  const bank = await learningBank("MGL-3");
  expect(bank.size).toBeGreaterThan(6000);
  const tf = [...bank.values()].filter((s) => s.question.type === "truefalse");
  expect(tf).toHaveLength(332);
  expect(tf.every((s) => [0, 1].includes(s.question.correctIndex!))).toBe(true);
});

it("keeps grading available when stale moves and creates overlap a newer published bank", async () => {
  const original = await learningBank("MUG-3");
  const first = [...original.values()].find(entry => entry.chapterId !== 2)!;
  mocks.list.mockResolvedValueOnce([
    {
      moduleCode: "MUG-3", questionId: String(first.question.id), chapterId: 2,
      baseVersion: "old-bank-version", targetChapterId: first.chapterId, targetSubjectId: "anatomy",
      question: { ...first.question, text: "Stale moved question" },
    },
    {
      moduleCode: "MUG-3", questionId: String(first.question.id), chapterId: first.chapterId,
      baseVersion: "created", subjectId: "anatomy", question: first.question,
    },
  ]);
  const actual = await learningBank("MUG-3");
  expect(actual.size).toBe(original.size);
  expect(actual.get(String(first.question.id))).toEqual(first);

  const question = { ...first.question, text: "Published correction" };
  mocks.list.mockResolvedValueOnce([{
    moduleCode: "MUG-3", questionId: String(first.question.id), chapterId: first.chapterId,
    baseVersion: first.version, question,
  }]);
  expect((await learningBank("MUG-3")).get(String(first.question.id))).toMatchObject({
    question, version: createHash("sha256").update(JSON.stringify(question)).digest("hex"),
  });
});
