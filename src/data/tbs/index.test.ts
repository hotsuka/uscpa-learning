import { describe, it, expect } from "vitest";
import {
  allTBSQuestions,
  findTBSQuestionById,
  getTBSMockSetsBySubject,
  getTBSQuestionsBySubject,
} from "./index";

describe("通し模試用TBS", () => {
  const mockQuestions = (["BAR", "REG"] as const).flatMap((s) =>
    getTBSMockSetsBySubject(s).flatMap((set) => set.questions),
  );

  it("演習用の問題と重複させない（一覧に二重に並ぶため）", () => {
    const practiceIds = new Set(
      (["BAR", "REG"] as const).flatMap((s) => getTBSQuestionsBySubject(s).map((q) => q.id)),
    );
    expect(mockQuestions.filter((q) => practiceIds.has(q.id)).map((q) => q.id)).toEqual([]);
  });

  it("問題IDが全科目で一意で、詳細ページから引ける", () => {
    const ids = allTBSQuestions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of mockQuestions) expect(findTBSQuestionById(q.id)).toBe(q);
  });

  it("1回分は本番と同じ7問以内で、BARの問題だけ", () => {
    for (const set of getTBSMockSetsBySubject("BAR")) {
      expect(set.questions.length).toBeLessThanOrEqual(7);
      expect(set.questions.every((q) => q.subject === "BAR")).toBe(true);
    }
  });

  it("REGの1回分は本番と同じ8問で、REGの問題だけ", () => {
    for (const set of getTBSMockSetsBySubject("REG")) {
      expect(set.questions).toHaveLength(8);
      expect(set.questions.every((q) => q.subject === "REG")).toBe(true);
    }
  });
});
