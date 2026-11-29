import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { AUTO_SYNC_INTERVAL_MS, isAutoSyncDue, type AutoSyncStatus } from "./practiceLogAutoSync"

const statusAt = (lastRunAt: string): AutoSyncStatus => ({ lastRunAt, ok: true, added: 0, sent: 0 })

describe("isAutoSyncDue", () => {
  const now = new Date("2026-10-28T12:00:00.000Z").getTime()

  it("一度も同期していなければ同期する", () => {
    expect(isAutoSyncDue(null, now)).toBe(true)
  })

  it("前回から間隔が空いていなければ同期しない", () => {
    expect(isAutoSyncDue(statusAt(new Date(now - AUTO_SYNC_INTERVAL_MS + 1000).toISOString()), now)).toBe(false)
  })

  it("前回から間隔が空いていれば同期する", () => {
    expect(isAutoSyncDue(statusAt(new Date(now - AUTO_SYNC_INTERVAL_MS).toISOString()), now)).toBe(true)
  })

  it("記録が壊れていれば同期する", () => {
    expect(isAutoSyncDue(statusAt("broken"), now)).toBe(true)
  })
})

// navigator.locks の無い環境（jsdom）で、このタブの中だけのロックが働くことを確かめる
describe("withPracticeLogLock", () => {
  beforeEach(() => vi.resetModules())

  it("実行中に ifAvailable で呼ぶと待たずに null を返す", async () => {
    const { withPracticeLogLock } = await import("./practiceLogAutoSync")
    let release!: () => void
    const first = withPracticeLogLock(() => new Promise<string>((resolve) => (release = () => resolve("first"))))
    await Promise.resolve()

    expect(await withPracticeLogLock(async () => "second", { ifAvailable: true })).toBeNull()
    release()
    expect(await first).toBe("first")
  })

  it("待つ指定なら、前の実行が終わってから順に実行する", async () => {
    const { withPracticeLogLock } = await import("./practiceLogAutoSync")
    const order: string[] = []
    let release!: () => void
    const first = withPracticeLogLock(async () => {
      await new Promise<void>((resolve) => (release = resolve))
      order.push("first")
    })
    const second = withPracticeLogLock(async () => {
      order.push("second")
    })
    await Promise.resolve()
    release()
    await Promise.all([first, second])

    expect(order).toEqual(["first", "second"])
  })

  it("前の実行が失敗しても次は実行する", async () => {
    const { withPracticeLogLock } = await import("./practiceLogAutoSync")
    await expect(withPracticeLogLock(async () => { throw new Error("失敗") })).rejects.toThrow("失敗")

    expect(await withPracticeLogLock(async () => "ok")).toBe("ok")
  })
})

// 4ストアの読み込み（jsdom には IndexedDB が無いので localStorage から）が終わるのを待つ
const hydrateStores = async () => {
  const stores = await Promise.all([
    import("@/stores/questionBankStore").then((m) => m.useQuestionBankStore),
    import("@/stores/tbsBankStore").then((m) => m.useTBSBankStore),
    import("@/stores/mockExamStore").then((m) => m.useMockExamStore),
    import("@/stores/flashcardStore").then((m) => m.useFlashcardStore),
  ])
  await Promise.all(stores.map((store) => store.persist.rehydrate()))
}

const remoteMcqChunk = async (item: { questionId: string; topic: string; selectedAnswer: string; isCorrect: boolean; attemptedAt: string }) => {
  const { buildChunks, serializeChunk } = await import("./practiceLog")
  const [chunk] = buildChunks("mcq", [item], "other-device")
  const { segments, hash } = serializeChunk(chunk)
  return { pageId: "p1", key: chunk.key, deviceId: "other-device", kind: "mcq", date: chunk.date, seq: chunk.seq, count: 1, hash, schemaVersion: 1, segments, lastEditedTime: "" }
}

describe("runPracticeLogAutoSync", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("一度も同期できていないうちは、回答後の送信をしない", async () => {
    await hydrateStores()
    const { runPracticeLogAutoSync } = await import("./practiceLogAutoSync")

    expect(await runPracticeLogAutoSync({ pull: false })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("Notion側が未設定なら失敗を記録し、以後は試さない", async () => {
    await hydrateStores()
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "Practice log is not configured" }), { status: 503 }))
    const { runPracticeLogAutoSync, readAutoSyncStatus } = await import("./practiceLogAutoSync")

    const status = await runPracticeLogAutoSync({ pull: true })
    expect(status).toMatchObject({ ok: false })
    expect(status?.error).toContain("Practice log is not configured")
    expect(readAutoSyncStatus()).toMatchObject({ ok: false })

    expect(await runPracticeLogAutoSync({ pull: true })).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("取り込むものも送るものも無ければ、Notionを読むだけで終わる", async () => {
    await hydrateStores()
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ chunks: [] }), { status: 200 }))
    const { runPracticeLogAutoSync } = await import("./practiceLogAutoSync")

    expect(await runPracticeLogAutoSync({ pull: true })).toMatchObject({ ok: true, added: 0, sent: 0 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toContain("excludeDeviceId=")
  })

  it("取り込みに失敗しても、この端末の回答は送る", async () => {
    await hydrateStores()
    const { useQuestionBankStore } = await import("@/stores/questionBankStore")
    useQuestionBankStore.setState({
      attempts: [{ questionId: "q1", topic: "t", selectedAnswer: "A", isCorrect: true, attemptedAt: "2026-11-29T01:00:00.000Z" }],
    })
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const { chunks } = JSON.parse(String(init.body)) as { chunks: { key: string }[] }
        return new Response(JSON.stringify({ results: chunks.map((c) => ({ key: c.key })) }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: "Notion API error" }), { status: 500 })
    })
    const { runPracticeLogAutoSync } = await import("./practiceLogAutoSync")

    const status = await runPracticeLogAutoSync({ pull: true })
    expect(status).toMatchObject({ ok: false, sent: 1 })
    expect(status?.error).toContain("取り込みに失敗: ")
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(true)
  })

  it("回答履歴の読み込みに失敗したストアがあれば同期せず、壊れた保存値も上書きしない", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    localStorage.setItem("uscpa-question-bank", "{壊れたJSON")
    await hydrateStores().catch(() => {})
    const { useQuestionBankStore } = await import("@/stores/questionBankStore")
    useQuestionBankStore.setState({
      attempts: [{ questionId: "q1", topic: "t", selectedAnswer: "A", isCorrect: true, attemptedAt: "2026-11-29T01:00:00.000Z" }],
    })
    const { runPracticeLogAutoSync } = await import("./practiceLogAutoSync")

    const status = await runPracticeLogAutoSync({ pull: true })
    expect(status?.ok).toBe(false)
    expect(status?.error).toContain("読み込みに失敗")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(localStorage.getItem("uscpa-question-bank")).toBe("{壊れたJSON")
  })
})

describe("pullPracticeLog の保存", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    localStorage.clear()
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("取り込んだ回答を、元の回答と一緒に保存先へ書く", async () => {
    const remoteItem = { questionId: "q2", topic: "t", selectedAnswer: "B", isCorrect: false, attemptedAt: "2026-11-28T01:00:00.000Z" }
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ chunks: [await remoteMcqChunk(remoteItem)] }), { status: 200 }))
    const own = { questionId: "q1", topic: "t", selectedAnswer: "A", isCorrect: true, attemptedAt: "2026-11-29T01:00:00.000Z" }
    localStorage.setItem("uscpa-question-bank", JSON.stringify({ state: { attempts: [own] }, version: 14 }))
    await hydrateStores()
    const autoBackup = await import("@/lib/backup/autoBackup")
    vi.spyOn(autoBackup, "saveSnapshots").mockResolvedValue()

    const { pullPracticeLog } = await import("./practiceLogPull")
    const result = await pullPracticeLog()

    expect(result.added.mcq).toBe(1)
    const saved = JSON.parse(localStorage.getItem("uscpa-question-bank") ?? "{}") as { state: { attempts: { questionId: string }[] } }
    expect(saved.state.attempts.map((a) => a.questionId).sort()).toEqual(["q1", "q2"])
  })
})
