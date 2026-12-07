/**
 * TBSの採点
 *
 * 本番のTBSは欄ごとに部分点が付くため、表のタスクは「正解した欄の数」を点にする。
 * 数値・選択・研究のタスクは1問1点。問題の得点 = 獲得点 / 満点（未回答のタスクも満点に含める）。
 */

import type {
  TBSAnswerValue,
  TBSQuestion,
  TBSTableCell,
  TBSTableConfig,
  TBSTask,
  TBSTaskAttempt,
} from "@/types/tbs";

// ASC引用の正規化: 数字以外の区切りをハイフンに統一（"ASC 606-10-32-28" → "606-10-32-28"）
const normalizeCitation = (value: string): string =>
  value.replace(/[^0-9]+/g, "-").replace(/^-+|-+$/g, "");

export const tableCellKey = (
  cell: Pick<TBSTableCell, "rowLabel" | "colLabel">,
): string => `${cell.rowLabel}__${cell.colLabel}`;

/** 文字の欄に出すプルダウンの選択肢。欄の指定 → 表全体の指定の順。無ければ自由入力 */
export const getCellOptions = (
  cell: TBSTableCell,
  config: TBSTableConfig,
): string[] | undefined =>
  typeof cell.correctValue === "string"
    ? (cell.options ?? config.options)
    : undefined;

/** テーブルセルの正誤判定（数値は許容誤差つき、文字列は大文字小文字・前後空白を無視） */
export const checkTableCell = (
  cell: TBSTableCell,
  rawInput: string,
): boolean => {
  if (typeof cell.correctValue === "number") {
    if (rawInput.trim() === "") return false;
    const tolerance = cell.tolerance ?? 0;
    return Math.abs(Number(rawInput) - cell.correctValue) <= tolerance;
  }
  return (
    rawInput.trim().toLowerCase() === cell.correctValue.trim().toLowerCase()
  );
};

/** タスクの点数。表は欄の数が満点、それ以外は1点満点 */
export const scoreTask = (
  task: TBSTask,
  answer: TBSAnswerValue | null,
): { earned: number; possible: number } => {
  if (task.answerType === "table") {
    const cells = task.tableConfig?.cells ?? [];
    if (
      answer === null ||
      typeof answer !== "object" ||
      Array.isArray(answer)
    ) {
      return { earned: 0, possible: cells.length };
    }
    const earned = cells.filter((cell) =>
      checkTableCell(cell, answer[tableCellKey(cell)] ?? ""),
    ).length;
    return { earned, possible: cells.length };
  }

  const correct = task.correctAnswer;
  if (answer === null || correct === undefined)
    return { earned: 0, possible: 1 };

  let ok: boolean;
  if (task.answerType === "number") {
    ok = Math.abs(Number(answer) - Number(correct)) <= (task.tolerance ?? 0);
  } else if (task.answerType === "multiselect") {
    const a = [...(answer as string[])].sort();
    const c = [...(correct as string[])].sort();
    ok = JSON.stringify(a) === JSON.stringify(c);
  } else if (task.answerType === "research") {
    ok =
      normalizeCitation(String(answer)) === normalizeCitation(String(correct));
  } else {
    ok = String(answer) === String(correct);
  }
  return { earned: ok ? 1 : 0, possible: 1 };
};

/** タスクを全問正解したか（タブの正誤表示に使う） */
export const isTaskFullyCorrect = (
  task: TBSTask,
  answer: TBSAnswerValue,
): boolean => {
  const { earned, possible } = scoreTask(task, answer);
  return possible > 0 && earned === possible;
};

/** 問題の得点（0〜100の整数） */
export const scoreTBSAttempt = (
  question: TBSQuestion,
  taskAttempts: TBSTaskAttempt[],
): number => {
  let earned = 0;
  let possible = 0;
  for (const task of question.tasks) {
    const attempt = taskAttempts.find((a) => a.taskId === task.id);
    const s = scoreTask(task, attempt?.userAnswer ?? null);
    earned += s.earned;
    possible += s.possible;
  }
  return possible === 0 ? 0 : Math.round((earned / possible) * 100);
};
