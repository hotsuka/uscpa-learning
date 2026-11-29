import { useQuestionBankStore } from "@/stores/questionBankStore";
import { useTBSBankStore } from "@/stores/tbsBankStore";
import { useMockExamStore } from "@/stores/mockExamStore";
import { useFlashcardStore } from "@/stores/flashcardStore";
import { getDeviceId } from "@/lib/utils";
import { saveSnapshots } from "@/lib/backup/autoBackup";
import { TARGET_KEYS } from "@/lib/backup/constants";
import { practiceStorage } from "@/lib/storage/practiceStorage";
import { assertPracticeStoresHydrated } from "@/lib/storage/practiceStoresHydration";
import type { PracticeLogRemoteChunk } from "@/lib/notion/practiceLog";
import {
  itemKey,
  mergePracticeLog,
  parseChunkPayload,
  type PracticeLogKind,
} from "./practiceLog";
import {
  readLocal,
  type LocalPracticeLog,
} from "./practiceLogPush";

/**
 * 他の端末がNotionへ送った問題演習ログを取り込む
 *
 * ローカルに無い回答を足すだけで、ローカルの回答を消したり書き換えたりはしない。
 * 取り込む前に3つのストアをIndexedDBへバックアップし、バックアップできなければ取り込まない。
 * 取り込んだ回答には imported を付け、この端末の分としてNotionへ送り直さない。
 */

export type PracticeLogCounts = Record<PracticeLogKind, number>;

export interface PullPlan {
  /** ローカルに無く、足す回答（imported 付き） */
  additions: LocalPracticeLog;
  added: PracticeLogCounts;
  /** 読めなかったチャンク（JSONが壊れている・未知の形式・種類が不明） */
  unreadableChunks: string[];
}

/** Notionのチャンクから、ローカルに無い他の端末の回答を選ぶ */
export function planPracticeLogPull(params: {
  local: LocalPracticeLog;
  deviceId: string;
  remote: PracticeLogRemoteChunk[];
}): PullPlan {
  const additions: LocalPracticeLog = { mcq: [], tbs: [], mock: [], flash: [] };
  const seen: Record<PracticeLogKind, Set<string>> = {
    mcq: new Set(params.local.mcq.map((item) => itemKey("mcq", item))),
    tbs: new Set(params.local.tbs.map((item) => itemKey("tbs", item))),
    mock: new Set(params.local.mock.map((item) => itemKey("mock", item))),
    flash: new Set(params.local.flash.map((item) => itemKey("flash", item))),
  };
  const unreadableChunks: string[] = [];

  for (const chunk of params.remote) {
    // この端末のチャンクは元からローカルにある分なので読まない
    if (chunk.deviceId === params.deviceId) continue;
    const parsed = chunk.kind
      ? parseChunkPayload(chunk.kind, chunk.segments)
      : null;
    if (!chunk.kind || !parsed) {
      unreadableChunks.push(chunk.key || chunk.pageId);
      continue;
    }
    const kind = chunk.kind;
    for (const item of parsed.items) {
      const key = itemKey(kind, item);
      if (seen[kind].has(key)) continue;
      seen[kind].add(key);
      (additions[kind] as unknown[]).push({ ...item, imported: true });
    }
  }

  return {
    additions,
    added: {
      mcq: additions.mcq.length,
      tbs: additions.tbs.length,
      mock: additions.mock.length,
      flash: additions.flash.length,
    },
    unreadableChunks,
  };
}

/** Notionの問題演習ログAPIが失敗したときのエラー。503 なら未設定 */
export class PracticeLogHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PracticeLogHttpError";
  }
}

export interface PullResult {
  added: PracticeLogCounts;
  /** 他の端末のチャンクの数 */
  remoteChunks: number;
  unreadableChunks: string[];
  /** 取り込む前にバックアップを取ったか（足すものが無ければ取らない） */
  backedUp: boolean;
}

/** 他の端末の回答をNotionから読み、ローカルに無いものだけを足す */
export async function pullPracticeLog(): Promise<PullResult> {
  assertPracticeStoresHydrated();
  const deviceId = getDeviceId();
  const response = await fetch(
    `/api/notion/practice-log?excludeDeviceId=${encodeURIComponent(deviceId)}`,
  );
  if (!response.ok) {
    const body: { error?: string } = await response.json().catch(() => ({}));
    throw new PracticeLogHttpError(
      body.error ?? `HTTP ${response.status}`,
      response.status,
    );
  }
  const { chunks }: { chunks: PracticeLogRemoteChunk[] } =
    await response.json();

  const plan = planPracticeLogPull({
    local: readLocal(),
    deviceId,
    remote: chunks,
  });
  const result: PullResult = {
    added: plan.added,
    remoteChunks: chunks.length,
    unreadableChunks: plan.unreadableChunks,
    backedUp: false,
  };
  const totalAdded =
    plan.added.mcq + plan.added.tbs + plan.added.mock + plan.added.flash;
  if (totalAdded === 0) return result;

  // 取り込む前の状態をIndexedDBへ保存する。保存できなければ何も変えずに止める
  const entries: { originalKey: string; data: string }[] = [];
  for (const key of TARGET_KEYS) {
    const raw = await practiceStorage.getRaw(key);
    if (raw !== null) entries.push({ originalKey: key, data: raw });
  }
  try {
    await saveSnapshots("pre-import", entries);
  } catch (error) {
    throw new Error(
      `バックアップに失敗したため取り込みを中止しました: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  result.backedUp = entries.length > 0;

  // 関数形式で現在の状態に足すので、バックアップ中に解いた回答も失われない。
  // 保存（IndexedDB への書き込み）は非同期なので、終わるのを待ってから失敗を確かめる
  await Promise.all([
    useQuestionBankStore.setState((state) => ({
      attempts: mergePracticeLog("mcq", state.attempts, plan.additions.mcq)
        .items,
    })),
    useTBSBankStore.setState((state) => ({
      attempts: mergePracticeLog("tbs", state.attempts, plan.additions.tbs)
        .items,
    })),
    useMockExamStore.setState((state) => ({
      results: mergePracticeLog("mock", state.results, plan.additions.mock)
        .items,
    })),
    useFlashcardStore.setState((state) => ({
      reviews: mergePracticeLog("flash", state.reviews, plan.additions.flash)
        .items,
    })),
  ]);
  const writeError = practiceStorage.lastWriteError();
  if (writeError) {
    throw new Error(
      `取り込んだ回答 ${totalAdded.toLocaleString()} 件を保存できませんでした: ${writeError}`,
    );
  }

  return result;
}
