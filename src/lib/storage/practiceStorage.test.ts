import { describe, it, expect, vi } from "vitest"
import { createPracticeStorage, type KvBackend, type LegacyStorage } from "./practiceStorage"

const KEY = "uscpa-question-bank"
const RAW = JSON.stringify({ state: { attempts: [{ questionId: "q1" }] }, version: 14 })

const memoryKv = (initial: Record<string, string> = {}): KvBackend & { data: Map<string, string> } => {
  const data = new Map(Object.entries(initial))
  return {
    data,
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => {
      data.set(key, value)
    },
  }
}

const memoryLegacy = (initial: Record<string, string> = {}): LegacyStorage & { data: Map<string, string> } => {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

describe("practiceStorage の引っ越し", () => {
  it("localStorage にだけある値は、バックアップを残してから IndexedDB へ移し、localStorage から消す", async () => {
    const kv = memoryKv()
    const legacy = memoryLegacy({ [KEY]: RAW })
    const order: string[] = []
    const saveMoveBackup = vi.fn(async (key: string, raw: string) => {
      order.push("backup")
      expect([key, raw]).toEqual([KEY, RAW])
    })
    const storage = createPracticeStorage({ kv, legacy, saveMoveBackup })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    expect(saveMoveBackup).toHaveBeenCalledTimes(1)
    expect(order).toEqual(["backup"])
    expect(kv.data.get(KEY)).toBe(RAW)
    expect(legacy.data.has(KEY)).toBe(false)
  })

  it("バックアップに失敗したら、IndexedDB に書かず localStorage も消さない", async () => {
    const kv = memoryKv()
    const legacy = memoryLegacy({ [KEY]: RAW })
    const storage = createPracticeStorage({ kv, legacy, saveMoveBackup: async () => { throw new Error("容量不足") } })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    expect(kv.data.has(KEY)).toBe(false)
    expect(legacy.data.get(KEY)).toBe(RAW)
  })

  it("読み戻した値が一致しなければ、localStorage を消さない", async () => {
    const kv = memoryKv()
    // 最初の読み込みは空、書いた後の読み戻しでは違う値が返る
    kv.get = async () => (kv.data.has(KEY) ? "{}" : null)
    const legacy = memoryLegacy({ [KEY]: RAW })
    const storage = createPracticeStorage({ kv, legacy, saveMoveBackup: async () => {} })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    expect(legacy.data.get(KEY)).toBe(RAW)
  })

  it("IndexedDB への書き込みに失敗したら、localStorage を消さない", async () => {
    const kv = memoryKv()
    kv.set = async () => { throw new Error("abort") }
    const legacy = memoryLegacy({ [KEY]: RAW })
    const storage = createPracticeStorage({ kv, legacy, saveMoveBackup: async () => {} })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    expect(legacy.data.get(KEY)).toBe(RAW)
  })

  it("IndexedDB に値があれば、それを返して localStorage には触らない", async () => {
    const kv = memoryKv({ [KEY]: RAW })
    const legacy = memoryLegacy({ [KEY]: "old" })
    const saveMoveBackup = vi.fn(async () => {})
    const storage = createPracticeStorage({ kv, legacy, saveMoveBackup })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    expect(saveMoveBackup).not.toHaveBeenCalled()
    expect(legacy.data.get(KEY)).toBe("old")
  })

  it("IndexedDB が読めなければ localStorage の値で起動し、引っ越さない", async () => {
    const kv = memoryKv()
    kv.get = async () => { throw new Error("blocked") }
    const legacy = memoryLegacy({ [KEY]: RAW })
    const saveMoveBackup = vi.fn(async () => {})
    const storage = createPracticeStorage({ kv, legacy, saveMoveBackup })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    expect(saveMoveBackup).not.toHaveBeenCalled()
    expect(legacy.data.get(KEY)).toBe(RAW)
  })

  it("IndexedDB が無い環境では localStorage を読み書きする", async () => {
    const legacy = memoryLegacy({ [KEY]: RAW })
    const storage = createPracticeStorage({ kv: null, legacy, saveMoveBackup: async () => {} })

    expect(await storage.getRaw(KEY)).toBe(RAW)
    await storage.setRaw(KEY, "new")
    expect(legacy.data.get(KEY)).toBe("new")
  })

  it("どちらにも無ければ null", async () => {
    const storage = createPracticeStorage({ kv: memoryKv(), legacy: memoryLegacy(), saveMoveBackup: async () => {} })
    expect(await storage.getRaw(KEY)).toBeNull()
  })
})

describe("practiceStorage の zustand 用ストレージ", () => {
  it("読み込みが済む前の書き込みは捨て、本物の履歴を初期値で上書きしない", async () => {
    const kv = memoryKv({ [KEY]: RAW })
    const storage = createPracticeStorage({ kv, legacy: memoryLegacy(), saveMoveBackup: async () => {} })

    await storage.stateStorage.setItem(KEY, "{\"state\":{\"attempts\":[]},\"version\":14}")
    expect(kv.data.get(KEY)).toBe(RAW)

    expect(await storage.stateStorage.getItem(KEY)).toBe(RAW)
    await storage.stateStorage.setItem(KEY, "after")
    expect(kv.data.get(KEY)).toBe("after")
  })

  it("書き込みに失敗したら記録する", async () => {
    const kv = memoryKv()
    const storage = createPracticeStorage({ kv, legacy: memoryLegacy(), saveMoveBackup: async () => {} })
    await storage.stateStorage.getItem(KEY)
    kv.set = async () => { throw new Error("abort") }

    await storage.stateStorage.setItem(KEY, "x")
    expect(storage.lastWriteError()).toBe("abort")
  })

  it("移行前バックアップ用に、直近に読んだ値を同期的に返す", async () => {
    const storage = createPracticeStorage({ kv: memoryKv({ [KEY]: RAW }), legacy: memoryLegacy(), saveMoveBackup: async () => {} })
    await storage.getRaw(KEY)
    expect(storage.peekRaw(KEY)).toBe(RAW)
  })
})
