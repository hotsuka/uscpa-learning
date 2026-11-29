import type { StateStorage } from "zustand/middleware";
import { TARGET_KEYS } from "@/lib/backup/constants";

/**
 * 問題演習系の4ストア（問題バンク・TBS・模試・フラッシュカード）の保存先。
 *
 * iPad（Safari系）は localStorage に約250万文字しか入らず、回答履歴があふれたため IndexedDB に移した。
 * 値は localStorage 時代と同じ `{"state":{...},"version":N}` の文字列のまま保存する。
 * バックアップ・JSON書き出し・外部スクリプトはこの文字列の形式に依存しているので変えない。
 *
 * localStorage にだけ値がある（移行前の）ときは、読むときに一度だけ引っ越す:
 *   1. 元の文字列をバックアップ（自動の世代整理の対象外）に残す
 *   2. IndexedDB に書き、読み戻して完全一致を確かめる
 *   3. 一致したときだけ localStorage から消して空きを戻す
 * どこかで失敗したら localStorage は消さず、その値で起動する（次回また試す）。
 */

const DB_NAME = "uscpa-practice-store";
const DB_VERSION = 1;
const KV_STORE = "kv";

/** 値の読み書き先（本番は IndexedDB、テストではメモリ） */
export interface KvBackend {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

/** localStorage 互換の旧保存先 */
export type LegacyStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface PracticeStorageDeps {
  /** IndexedDB が使えない環境では null（localStorage だけで動く） */
  kv: KvBackend | null;
  legacy: LegacyStorage;
  /** 引っ越し前の元の文字列をバックアップに残す。失敗したら reject */
  saveMoveBackup: (key: string, raw: string) => Promise<void>;
}

export interface PracticeStorage {
  /** 現在の値（生の文字列）。必要なら引っ越しも行う */
  getRaw(key: string): Promise<string | null>;
  /** 値を書く（復元・JSON読み込み用。ストアの読み込みを待たない） */
  setRaw(key: string, raw: string): Promise<void>;
  /** 直近に読み書きした値。移行前バックアップ（同期処理の migrate 内）から使う */
  peekRaw(key: string): string | null;
  /** zustand persist 用。読み込みが済む前の書き込みは捨てる */
  stateStorage: StateStorage;
  /** 最後に起きた書き込みの失敗（設定画面の表示用） */
  lastWriteError(): string | null;
  /**
   * zustand persist の onRehydrateStorage 用。
   * 読み込み（壊れたJSON・migrate の失敗など）に失敗したストアは、以後の書き込みを止める。
   * 止めないと、空のままのストアが次の回答で保存され、IndexedDB の本物の履歴を上書きしてしまう。
   */
  onRehydrate<S>(key: string): (state?: S, error?: unknown) => void;
  /** 読み込みに失敗したキー */
  failedKeys(): readonly string[];
  /** 読み込みの失敗を購読する。戻り値で解除する */
  subscribeFailures(listener: () => void): () => void;
  /** 以後、ストアからの保存をすべて止める（復元してから再読み込みするまでの間に使う） */
  suspendWrites(): void;
  /** 保存を止めているか */
  writesSuspended(): boolean;
}

export function createPracticeStorage(
  deps: PracticeStorageDeps,
): PracticeStorage {
  const cache = new Map<string, string | null>();
  // 読み込みが済んだキー。済む前に来た書き込みは、初期値（空）で本物の履歴を上書きしかねないので捨てる
  const loaded = new Set<string>();
  // 読み込みに失敗したキー。書き込みを止める
  const failed = new Set<string>();
  const failureListeners = new Set<() => void>();
  // キーごとの直近の書き込みの失敗。成功すればそのキーの分は消す
  const writeErrors = new Map<string, string>();
  let suspended = false;

  const readLegacy = (key: string): string | null => {
    try {
      return deps.legacy.getItem(key);
    } catch {
      return null;
    }
  };

  /** localStorage → IndexedDB の引っ越し。成功したら true */
  const moveFromLegacy = async (
    kv: KvBackend,
    key: string,
    raw: string,
  ): Promise<boolean> => {
    try {
      await deps.saveMoveBackup(key, raw);
      await kv.set(key, raw);
      const written = await kv.get(key);
      if (written !== raw) {
        console.error(
          "[PracticeStorage] 引っ越し後の読み戻しが一致しないため、localStorage を残します:",
          key,
        );
        return false;
      }
      deps.legacy.removeItem(key);
      return true;
    } catch (error) {
      console.error(
        "[PracticeStorage] 引っ越しに失敗したため、localStorage を残します:",
        key,
        error,
      );
      return false;
    }
  };

  const getRaw = async (key: string): Promise<string | null> => {
    const kv = deps.kv;
    let value: string | null;
    if (!kv) {
      value = readLegacy(key);
    } else {
      let stored: string | null = null;
      let kvReadable = true;
      try {
        stored = await kv.get(key);
      } catch (error) {
        console.error(
          "[PracticeStorage] IndexedDB から読めませんでした:",
          key,
          error,
        );
        kvReadable = false;
      }
      if (stored !== null) {
        value = stored;
      } else {
        value = readLegacy(key);
        if (value !== null && kvReadable) await moveFromLegacy(kv, key, value);
      }
    }
    cache.set(key, value);
    return value;
  };

  const setRaw = async (key: string, raw: string): Promise<void> => {
    cache.set(key, raw);
    if (deps.kv) {
      await deps.kv.set(key, raw);
    } else {
      deps.legacy.setItem(key, raw);
    }
  };

  const stateStorage: StateStorage = {
    getItem: async (key) => {
      const value = await getRaw(key);
      loaded.add(key);
      return value;
    },
    setItem: async (key, value) => {
      if (suspended) return;
      if (!loaded.has(key) || failed.has(key)) {
        console.warn(
          "[PracticeStorage] 読み込みが済んでいないストアの書き込みを捨てました:",
          key,
        );
        return;
      }
      try {
        await setRaw(key, value);
        writeErrors.delete(key);
      } catch (error) {
        writeErrors.set(
          key,
          error instanceof Error ? error.message : String(error),
        );
        console.error("[PracticeStorage] 保存に失敗しました:", key, error);
      }
    },
    // ストアから消す操作は無い。引っ越し済みの localStorage にも触らない
    removeItem: async () => {},
  };

  return {
    getRaw,
    setRaw,
    peekRaw: (key) => cache.get(key) ?? readLegacy(key),
    stateStorage,
    lastWriteError: () => writeErrors.values().next().value ?? null,
    onRehydrate: <S,>(key: string) => (_state?: S, error?: unknown) => {
      if (!error) return;
      failed.add(key);
      console.error(
        "[PracticeStorage] 読み込みに失敗したため、このストアの保存を止めます:",
        key,
        error,
      );
      for (const listener of failureListeners) listener();
    },
    failedKeys: () => [...failed],
    suspendWrites: () => {
      suspended = true;
    },
    writesSuspended: () => suspended,
    subscribeFailures: (listener) => {
      failureListeners.add(listener);
      return () => {
        failureListeners.delete(listener);
      };
    },
  };
}

// ---- ブラウザ用 ----

let dbPromise: Promise<IDBDatabase> | null = null;

const openPracticeDB = (): Promise<IDBDatabase> => {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(KV_STORE)) {
          request.result.createObjectStore(KV_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () =>
        reject(
          new Error("他のタブがデータベースを使用中のため開けませんでした"),
        );
    }).catch((error: unknown) => {
      // 次回また開き直せるようにする
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
};

const idbBackend: KvBackend = {
  get: async (key) => {
    const db = await openPracticeDB();
    return new Promise<string | null>((resolve, reject) => {
      const request = db
        .transaction(KV_STORE, "readonly")
        .objectStore(KV_STORE)
        .get(key);
      request.onsuccess = () =>
        resolve(typeof request.result === "string" ? request.result : null);
      request.onerror = () => reject(request.error);
    });
  },
  set: async (key, value) => {
    const db = await openPracticeDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KV_STORE, "readwrite");
      tx.objectStore(KV_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      // 容量不足などでのコミット失敗は abort だけが発火する
      tx.onabort = () =>
        reject(
          tx.error ??
            new Error("ブラウザ内のデータベースへの保存が中断されました"),
        );
    });
  },
};

// サーバーでは使われない。localStorage が無い環境でも落ちないようにする
const noopLegacy: LegacyStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const isBrowser = typeof window !== "undefined";

export const practiceStorage: PracticeStorage = createPracticeStorage({
  kv: isBrowser && typeof indexedDB !== "undefined" ? idbBackend : null,
  legacy:
    isBrowser && typeof localStorage !== "undefined"
      ? localStorage
      : noopLegacy,
  saveMoveBackup: async (key, raw) => {
    // autoBackup は IndexedDB を開くので、使うときに読み込む（循環importも避ける）
    const { saveSnapshots } = await import("@/lib/backup/autoBackup");
    await saveSnapshots("pre-idb-move", [{ originalKey: key, data: raw }]);
  },
});

/** この保存先を使うキーか（問題演習系の4ストア） */
export const isPracticeKey = (key: string): boolean =>
  (TARGET_KEYS as readonly string[]).includes(key);

/**
 * バックアップ・JSON書き出し用に、保存値の生の文字列を同期的に読む。
 * 問題演習系の4ストアは IndexedDB にあるので、読み込み・書き込みのたびに控えている値を返す。
 * ダウンロードは操作の直後に同期的に始めないと Safari が止めるため、非同期の読み出しは使わない。
 */
export function readRawForBackup(key: string): string | null {
  if (isPracticeKey(key)) return practiceStorage.peekRaw(key);
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * 復元・JSON読み込み用に、保存値の生の文字列を書く。呼び出し側で `window.location.reload()` を行うこと。
 * 書いた後はストアからの保存を止める。再読み込みまでの間に、画面に残っている古い状態で上書きしないため。
 */
export async function writeRawForRestore(
  key: string,
  raw: string,
): Promise<void> {
  if (isPracticeKey(key)) {
    practiceStorage.suspendWrites();
    await practiceStorage.setRaw(key, raw);
    return;
  }
  localStorage.setItem(key, raw);
}
