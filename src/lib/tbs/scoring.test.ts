import { describe, expect, it } from "vitest";
import {
  getCellOptions,
  isTaskFullyCorrect,
  scoreTBSAttempt,
  scoreTask,
} from "./scoring";
import type { TBSQuestion, TBSTask, TBSTaskAttempt } from "@/types/tbs";

const tableTask: TBSTask = {
  id: "task-1",
  workTab: "Work Tab 1",
  title: "Basis",
  instruction: "Enter amounts.",
  answerType: "table",
  tableConfig: {
    columns: ["Amount", "Treatment"],
    rows: ["Interest", "Penalty"],
    options: ["Increase", "Decrease", "No effect"],
    cells: [
      {
        rowLabel: "Interest",
        colLabel: "Amount",
        correctValue: 700,
        tolerance: 0,
      },
      { rowLabel: "Interest", colLabel: "Treatment", correctValue: "Increase" },
      {
        rowLabel: "Penalty",
        colLabel: "Amount",
        correctValue: 100,
        tolerance: 0,
      },
      {
        rowLabel: "Penalty",
        colLabel: "Treatment",
        correctValue: "Decrease",
        options: ["Decrease", "No effect"],
      },
    ],
  },
  explanation: "-",
  explanationJa: "-",
};

const numberTask: TBSTask = {
  id: "task-2",
  workTab: "Work Tab 2",
  title: "Ending basis",
  instruction: "Enter amount.",
  answerType: "number",
  correctAnswer: 50600,
  explanation: "-",
  explanationJa: "-",
};

const question: TBSQuestion = {
  id: "reg-tbs-test-001",
  subject: "REG",
  topic: "Entity Taxation",
  title: "t",
  scenario: "s",
  exhibits: [],
  tasks: [tableTask, numberTask],
  difficulty: "intermediate",
  estimatedMinutes: 15,
  source: "test",
};

const attempt = (
  taskId: string,
  userAnswer: TBSTaskAttempt["userAnswer"],
): TBSTaskAttempt => ({
  tbsId: question.id,
  taskId,
  userAnswer,
  isCorrect: false,
  attemptedAt: "2026-12-07T00:00:00.000Z",
});

describe("TBSの採点", () => {
  it("表のタスクは欄ごとに部分点を付ける", () => {
    const answer = {
      Interest__Amount: "700",
      Interest__Treatment: "increase",
      Penalty__Amount: "0",
      Penalty__Treatment: "No effect",
    };
    expect(scoreTask(tableTask, answer)).toEqual({ earned: 2, possible: 4 });
    expect(isTaskFullyCorrect(tableTask, answer)).toBe(false);
  });

  it("問題の得点は全タスクの欄数を満点にして計算し、未回答も満点に含める", () => {
    const tableAnswer = {
      Interest__Amount: "700",
      Interest__Treatment: "Increase",
      Penalty__Amount: "100",
      Penalty__Treatment: "No effect",
    };
    // 表 3/4 + 数値 1/1 = 4/5
    expect(
      scoreTBSAttempt(question, [
        attempt("task-1", tableAnswer),
        attempt("task-2", 50600),
      ]),
    ).toBe(80);
    // 数値タスク未回答: 3/5
    expect(scoreTBSAttempt(question, [attempt("task-1", tableAnswer)])).toBe(
      60,
    );
  });

  it("文字の欄の選択肢は欄の指定を優先し、数値の欄には出さない", () => {
    const [amount, interest, , penalty] = tableTask.tableConfig!.cells;
    expect(getCellOptions(amount, tableTask.tableConfig!)).toBeUndefined();
    expect(getCellOptions(interest, tableTask.tableConfig!)).toEqual([
      "Increase",
      "Decrease",
      "No effect",
    ]);
    expect(getCellOptions(penalty, tableTask.tableConfig!)).toEqual([
      "Decrease",
      "No effect",
    ]);
  });
});
