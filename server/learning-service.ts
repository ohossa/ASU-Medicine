import { ReportError } from "./report-service.js";
import { prepareReward } from "./learning-policy.js";
import { REWARDS, TITLES } from "../src/app/learning/contracts.js";
import type { LearningQuestionSnapshot } from "./learning-bank.js";
import type { QuestionSnapshot } from "../src/app/reports/contracts.js";
import { validateDisplayName } from "./profanity-filter.js";
interface Dependencies {
  authenticate: (token: string) => Promise<{ id: string }>;
  year: (id: string) => Promise<number>;
  bank: (code: string) => Promise<Map<string, LearningQuestionSnapshot>>;
  award: (
    id: string,
    year: number,
    rewards: NonNullable<ReturnType<typeof prepareReward>>[],
  ) => Promise<unknown>;
  dashboard: (id: string, year: number, period?: string, entriesCursor?: string) => Promise<unknown>;
  profile: (id: string, year: number) => Promise<{ level: number }>;
  saveProfile: (
    id: string,
    year: number,
    patch: Record<string, unknown>,
  ) => Promise<unknown>;
  rate: (id: string) => Promise<boolean>;
}
export function createLearningService(d: Dependencies) {
  async function account(token: string) {
    const { id } = await d.authenticate(token);
    const year = await d.year(id);
    if (!Number.isInteger(year) || year < 1 || year > 5)
      throw new ReportError(409, "Choose and save your academic year first.");
    return { id, year };
  }
  return {
    async overview(token: string, period = "weekly", entriesCursor?: string) {
      const { id, year } = await account(token);
      const scope = period === "all" ? "all" : "weekly";
      return entriesCursor === undefined
        ? d.dashboard(id, year, scope)
        : d.dashboard(id, year, scope, entriesCursor);
    },
    async submit(token: string, input: unknown) {
      const { id, year } = await account(token);
      if (!(await d.rate(id)))
        throw new ReportError(
          429,
          "Too many learning updates. Please retry later.",
        );
      const b = input as { moduleCode?: unknown; items?: unknown };
      if (
        !b ||
        typeof b.moduleCode !== "string" ||
        !/^[A-Z0-9-]+-[1-5]$/.test(b.moduleCode) ||
        !Array.isArray(b.items) ||
        b.items.length < 1 ||
        b.items.length > 100
      )
        throw new ReportError(400, "Invalid learning submission.");
      if (!b.moduleCode.endsWith("-" + year))
        throw new ReportError(409, "Sync your current academic year to submit these answers.");
      const bank = await d.bank(b.moduleCode),
        seen = new Set<string>(),
        unprocessedQuestionIds: string[] = [],
        rewards: NonNullable<ReturnType<typeof prepareReward>>[] = [];
      for (const item of b.items) {
        if (!item || typeof item.questionId !== "string")
          throw new ReportError(400, "Invalid learning question.");
        if (item.questionId.length > 180) {
          unprocessedQuestionIds.push(item.questionId);
          continue;
        }
        if (seen.has(item.questionId)) {
          continue; // Gracefully deduplicate repeated questions within batch
        }
        seen.add(item.questionId);
        const snapshot = bank.get(item.questionId);
        if (!snapshot ||
            (item.assessmentVersion !== undefined && item.assessmentVersion !== snapshot.assessmentVersion)) {
          unprocessedQuestionIds.push(item.questionId);
          continue;
        }
        const previousCount = rewards.length;
        if (["case", "casestudy"].includes(snapshot.question.type)) {
          const answers =
            item.answer && typeof item.answer === "object" ? item.answer : {};
          const parts = (snapshot.question.subQuestions ?? []) as QuestionSnapshot["question"][];
          const pendingParts = new Set(Object.keys(answers));
          for (const sub of parts) {
            const q = {
              ...sub,
              id: item.questionId + "/" + sub.id,
              text: (snapshot.question.text ?? "") + " " + (sub.text ?? ""),
            };
            const reward = prepareReward(
              { ...snapshot, question: q },
              answers[sub.id],
            );
            if (reward) {
              rewards.push(reward);
              pendingParts.delete(String(sub.id));
            }
          }
          if (pendingParts.size && rewards.length > previousCount) unprocessedQuestionIds.push(item.questionId);
        } else {
          const reward = prepareReward(snapshot, item.answer);
          if (reward) rewards.push(reward);
        }
        if (rewards.length === previousCount) unprocessedQuestionIds.push(item.questionId);
      }
      if (rewards.length > 300)
        throw new ReportError(400, "Too many question parts.");
      const result = rewards.length ? await d.award(id, year, rewards) : { personal: 0, competitive: 0 };
      return unprocessedQuestionIds.length ? { ...result as object, unprocessedQuestionIds } : result;
    },
    async settings(token: string, input: unknown) {
      const { id, year } = await account(token);
      const b = input as Record<string, unknown>;
      if (!b || typeof b !== "object" || Array.isArray(b))
        throw new ReportError(400, "Invalid settings.");
      const patch: Record<string, unknown> = {},
        p = await d.profile(id, year);
      if (b.optIn !== undefined) {
        if (typeof b.optIn !== "boolean")
          throw new ReportError(400, "Invalid consent.");
        patch.optIn = b.optIn;
      }
      if (b.alias !== undefined) {
        const validation = validateDisplayName(b.alias);
        if (!validation.valid) {
          throw new ReportError(400, validation.error ?? "Use an appropriate academic alias.");
        }
        patch.alias = (b.alias as string).trim();
      }
      for (const [field, pool] of [
        ["banner", REWARDS],
        ["title", TITLES],
      ] as const) {
        if (b[field] !== undefined) {
          const option = pool.find((r) => r.id === b[field]);
          if (!option || option.level > p.level)
            throw new ReportError(
              400,
              "Reach the required level to unlock this reward.",
            );
          patch[field] = option.id;
        }
      }
      return d.saveProfile(id, year, patch);
    },
  };
}
