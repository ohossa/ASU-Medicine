import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { reads, redis } = vi.hoisted(() => ({ reads: vi.fn(), redis: vi.fn() }));
vi.mock("../../../server/d1-client", () => ({
  isD1Configured: () => true,
  d1Query: async (sql: string, params: SQLInputValue[]) => reads(sql, params),
  d1QueryFirst: async (sql: string, params: SQLInputValue[]) => (await reads(sql, params))[0] ?? null,
}));
vi.mock("../../../server/report-store", () => ({ evalRedis: redis }));

import { editStore } from "../../../server/question-edit-store";

const draft = {
  moduleCode: "MUG-3", chapterId: 1, questionId: "q", baseVersion: "created",
  question: { id: "q", text: "Original question" }, updatedBy: "owner", updatedAt: "",
};

let database: DatabaseSync;
beforeEach(() => {
  database = new DatabaseSync(":memory:");
  database.exec(readFileSync("server/d1-schema.sql", "utf8"));
  reads.mockReset().mockImplementation(async (sql: string, params: SQLInputValue[]) => database.prepare(sql).all(...params));
  redis.mockClear();
});
afterEach(() => database.close());

it("rejects a stale move without deleting the published edit", async () => {
  await editStore.save(draft, 0);
  await expect(editStore.save({ ...draft, chapterId: 2 }, 0)).rejects.toMatchObject({ status: 409 });
  expect(await editStore.list("MUG-3")).toMatchObject([{ revision: 1, chapterId: 1 }]);
  await expect(editStore.save({ ...draft, chapterId: 2 }, 1)).resolves.toMatchObject({ revision: 2, chapterId: 2 });
  expect(await editStore.list("MUG-3")).toHaveLength(1);
  expect(await editStore.history("MUG-3")).toHaveLength(2);
});

it("commits only one competing update and retains the published revision", async () => {
  await editStore.save(draft, 0);
  const results = await Promise.allSettled([
    editStore.save({ ...draft, chapterId: 2 }, 1),
    editStore.save({ ...draft, chapterId: 3 }, 1),
  ]);
  expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
  const rejected = results.find(result => result.status === "rejected");
  expect(rejected?.reason).toMatchObject({ status: 409 });
  expect(await editStore.list("MUG-3")).toMatchObject([{ revision: 2 }]);
});

it("reports a storage outage without claiming a Redis or in-memory publication", async () => {
  reads.mockRejectedValue(new Error("Storage unavailable"));
  await expect(editStore.save(draft, 0)).rejects.toMatchObject({ status: 503 });
  await expect(editStore.list("MUG-3")).rejects.toMatchObject({ status: 503 });
  expect(redis).not.toHaveBeenCalled();
});
