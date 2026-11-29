import { useQuestionBankStore } from "@/stores/questionBankStore";
import { useTBSBankStore } from "@/stores/tbsBankStore";
import { useMockExamStore } from "@/stores/mockExamStore";
import { useFlashcardStore } from "@/stores/flashcardStore";
import { practiceStorage } from "./practiceStorage";

/**
 * 問題演習系の4ストアの読み込み状況。
 * IndexedDB からの読み込みは非同期なので、済むまでストアは空の初期値のまま。
 * その間に同期や集計を動かすと、空の履歴を前提に動いてしまう。
 */

const stores = () => [
  { key: "uscpa-question-bank", api: useQuestionBankStore.persist },
  { key: "uscpa-tbs-bank", api: useTBSBankStore.persist },
  { key: "uscpa-mock-exams", api: useMockExamStore.persist },
  { key: "uscpa-flashcards", api: useFlashcardStore.persist },
];

/** 4ストアすべての読み込みが成功しているか。同期はこれが true のときだけ動かす */
export function arePracticeStoresHydrated(): boolean {
  return stores().every(({ api }) => api.hasHydrated());
}

/**
 * 4ストアすべての読み込みが終わったか（成功または失敗）。画面を出してよいかの判定に使う。
 * 失敗したストアは保存が止まっているので、画面を出しても履歴は上書きされない。
 */
export function arePracticeStoresSettled(): boolean {
  const failed = practiceStorage.failedKeys();
  return stores().every(
    ({ key, api }) => api.hasHydrated() || failed.includes(key),
  );
}

/** 4ストアの読み込みが終わったら呼ぶ。終わっていればすぐ呼ぶ。戻り値で購読を解除する */
export function onPracticeStoresSettled(callback: () => void): () => void {
  if (arePracticeStoresSettled()) {
    callback();
    return () => {};
  }
  let done = false;
  const check = () => {
    if (done || !arePracticeStoresSettled()) return;
    done = true;
    callback();
  };
  const unsubscribes = [
    ...stores().map(({ api }) => api.onFinishHydration(check)),
    practiceStorage.subscribeFailures(check),
  ];
  return () => {
    for (const unsubscribe of unsubscribes) unsubscribe();
  };
}

/**
 * 同期の冒頭で呼ぶ。読み込みが済んでいない（または失敗した）ストアがあれば止める。
 * 空のストアを前提に取り込み・送信すると、すべてを「ローカルに無い」と見なしてしまう
 */
export function assertPracticeStoresHydrated(): void {
  if (arePracticeStoresHydrated()) return;
  const failed = practiceStorage.failedKeys();
  throw new Error(
    failed.length > 0
      ? `回答履歴の読み込みに失敗しているため同期しません（${failed.join(", ")}）`
      : "回答履歴の読み込みが終わっていないため同期しません",
  );
}
