import { describe, it, expect } from "vitest"
import {
  buildFreshMockExam,
  buildMockExam,
  countFreshMockRuns,
  countSeenQuestions,
  getMockExamMinutes,
  getMockExamQuestionCount,
  MOCK_EXAM_AREA_QUOTAS,
  MOCK_EXAM_QUESTION_COUNT,
} from "@/lib/mockExam"
import { getBarScopeForQuestion } from "@/data/questions/bar/barScope"
import { barFreshMockQuestionSets, barQuestionSets } from "@/data/questions/bar"
import { getRegQuestionById, regFreshMockQuestionSets, regQuestionSets } from "@/data/questions/reg"
import {
  getRegAreaForQuestion,
  getRegScopeForQuestion,
} from "@/data/questions/reg/regScope"

describe("countSeenQuestions", () => {
  it("questionIdごとの出題回数を集計する", () => {
    const counts = countSeenQuestions([
      { answers: [{ questionId: "a" }, { questionId: "b" }] },
      { answers: [{ questionId: "a" }] },
      {},
    ])
    expect(counts).toEqual({ a: 2, b: 1 })
  })
})

describe("buildMockExam", () => {
  it("50問をArea配分18/17/15で抽出する", () => {
    const entries = buildMockExam()
    expect(entries).toHaveLength(MOCK_EXAM_QUESTION_COUNT)
    const byArea = entries.reduce<Record<string, number>>((acc, e) => {
      acc[e.area] = (acc[e.area] ?? 0) + 1
      return acc
    }, {})
    expect(byArea).toEqual({ I: 18, II: 17, III: 15 })
  })

  it("同一模試内で問題が重複しない", () => {
    const ids = buildMockExam().map((e) => e.question.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("正解ラベルがシャッフル後の選択肢と整合する", () => {
    for (const entry of buildMockExam()) {
      const shuffled = entry.choices.find((c) => c.label === entry.correctAnswer)
      const original = entry.question.choices.find(
        (c) => c.label === entry.question.correctAnswer,
      )
      expect(shuffled?.text).toBe(original?.text)
      expect(entry.shuffledToOriginalLabel[entry.correctAnswer]).toBe(
        entry.question.correctAnswer,
      )
    }
  })

  it("出題履歴を渡すと未出題を優先して重複を抑える", () => {
    const seenCounts: Record<string, number> = {}
    let duplicates = 0
    // 20回分（延べ1000問）を連続で生成し、既出が再出題される回数を数える
    for (let i = 0; i < 20; i++) {
      for (const entry of buildMockExam(seenCounts)) {
        const id = entry.question.id
        if (seenCounts[id]) duplicates++
        seenCounts[id] = (seenCounts[id] ?? 0) + 1
      }
    }
    // 履歴を渡さない従来ロジックでは同条件で約144回の重複が発生する
    expect(duplicates).toBeLessThan(10)
  })

  it("全問が出題済みでも50問を返す", () => {
    const seenCounts: Record<string, number> = {}
    for (const entry of buildMockExam()) seenCounts[entry.question.id] = 1
    // 重みが同値に潰れても抽出が成立すること
    expect(buildMockExam(seenCounts)).toHaveLength(MOCK_EXAM_QUESTION_COUNT)
  })
})

describe("buildMockExam（BAR）", () => {
  it("50問をArea配分22/20/8で抽出する", () => {
    const entries = buildMockExam({}, "BAR")
    expect(entries).toHaveLength(MOCK_EXAM_QUESTION_COUNT)
    const byArea = entries.reduce<Record<string, number>>((acc, e) => {
      acc[e.area] = (acc[e.area] ?? 0) + 1
      return acc
    }, {})
    expect(byArea).toEqual({ I: 22, II: 20, III: 8 })
  })

  it("同一模試内で問題が重複しない", () => {
    const ids = buildMockExam({}, "BAR").map((e) => e.question.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("Area I に範囲外と判定済みの問題を出さない", () => {
    const setIdByQuestionId = new Map<string, string>()
    for (const set of barQuestionSets)
      for (const q of set.questions) setIdByQuestionId.set(q.id, set.id)
    // 抽出は乱数なので複数回回して取りこぼしを減らす
    for (let i = 0; i < 20; i++) {
      for (const entry of buildMockExam({}, "BAR").filter((e) => e.area === "I")) {
        const setId = setIdByQuestionId.get(entry.question.id)
        expect(setId).toBeDefined()
        expect(getBarScopeForQuestion(setId!, entry.question.id)).not.toBe("out")
      }
    }
  })

  it("企業側の年金会計（出題範囲外）を出さない", () => {
    for (let i = 0; i < 20; i++) {
      const ids = buildMockExam({}, "BAR").map((e) => e.question.id)
      expect(ids.filter((id) => id.startsWith("pen-"))).toEqual([])
    }
  })
})

describe("buildMockExam（REG）", () => {
  const setIdByQuestionId = new Map<string, string>()
  for (const set of regQuestionSets)
    for (const q of set.questions) setIdByQuestionId.set(q.id, set.id)

  it("1テストレット分の36問を、配分A（6/7/3/10/10）かB（5/7/4/9/11）で抽出する", () => {
    expect(getMockExamQuestionCount("REG")).toBe(36)
    expect(getMockExamMinutes("REG")).toBe(55)
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) {
      const entries = buildMockExam({}, "REG")
      expect(entries).toHaveLength(36)
      const byArea = entries.reduce<Record<string, number>>((acc, e) => {
        acc[e.area] = (acc[e.area] ?? 0) + 1
        return acc
      }, {})
      expect([
        { I: 6, II: 7, III: 3, IV: 10, V: 10 },
        { I: 5, II: 7, III: 4, IV: 9, V: 11 },
      ]).toContainEqual(byArea)
      seen.add(JSON.stringify(Object.entries(byArea).sort()))
    }
    // 30回のうちに両方の配分が出る（片方だけになる確率は 2^-29）
    expect(seen.size).toBe(2)
  })

  it("配分A・Bを足すと本番72問の配分（11/14/7/19/21）になる", () => {
    const [a, b] = MOCK_EXAM_AREA_QUOTAS.REG
    const sum = Object.fromEntries(
      Object.keys(a).map((k) => [k, (a[k as "I"] ?? 0) + (b[k as "I"] ?? 0)]),
    )
    expect(sum).toEqual({ I: 11, II: 14, III: 7, IV: 19, V: 21 })
  })

  it("同一模試内で問題が重複しない", () => {
    const ids = buildMockExam({}, "REG").map((e) => e.question.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("出題範囲外（贈与税・遺産税・信託）を出さない", () => {
    for (let i = 0; i < 20; i++) {
      for (const entry of buildMockExam({}, "REG")) {
        const setId = setIdByQuestionId.get(entry.question.id)
        expect(setId).toBeDefined()
        expect(getRegScopeForQuestion(setId!, entry.question.id)).not.toBe("out")
      }
    }
  })

  it("範囲内の全問に Area が割り当てられている（模試から漏れる問題が無い）", () => {
    const unmapped = regQuestionSets.flatMap((set) =>
      set.questions
        .filter((q) => getRegScopeForQuestion(set.id, q.id) !== "out")
        .filter((q) => getRegAreaForQuestion(set.id, q.id) === null)
        .map((q) => q.id),
    )
    expect(unmapped).toEqual([])
  })

  it("誤答レビュー用に問題IDから本文を引ける", () => {
    for (const entry of buildMockExam({}, "REG")) {
      expect(getRegQuestionById(entry.question.id)?.stem).toBe(entry.question.stem)
    }
  })
})

describe("buildFreshMockExam（REG初見模試）", () => {
  it("未解答の専用問題180問を、36問×5回に余りなく重複なく使い切る（配分は A・B 交互）", () => {
    const freshIds = new Set(
      regFreshMockQuestionSets.flatMap(({ set }) => set.questions.map((q) => q.id)),
    )
    expect(freshIds.size).toBe(180)
    expect(countFreshMockRuns(new Set(), "REG")).toBe(5)
    const attempted = new Set<string>()
    const quotasUsed: string[] = []
    for (let run = 0; run < 5; run++) {
      expect(countFreshMockRuns(attempted, "REG")).toBe(5 - run)
      const exam = buildFreshMockExam(attempted, "REG")!
      expect(exam).toHaveLength(36)
      const byArea: Record<string, number> = {}
      for (const { question, area } of exam) {
        expect(freshIds.has(question.id)).toBe(true)
        expect(attempted.has(question.id)).toBe(false)
        byArea[area] = (byArea[area] ?? 0) + 1
      }
      quotasUsed.push(JSON.stringify(Object.entries(byArea).sort()))
      for (const { question } of exam) attempted.add(question.id)
    }
    expect(attempted.size).toBe(180)
    expect(new Set(quotasUsed).size).toBe(2)
    expect(buildFreshMockExam(attempted, "REG")).toBeNull()
  })

  it("旧72問の初見模試を1回解いた後でも、残り108問を36問×3回で使い切れる", () => {
    // 旧仕様で1回目（72問・配分11/14/7/19/21）を解いた状態を再現する
    const attempted = new Set<string>()
    const quota: Record<string, number> = { I: 11, II: 14, III: 7, IV: 19, V: 21 }
    for (const { set, area } of regFreshMockQuestionSets) {
      for (const q of set.questions) {
        if ((quota[area] ?? 0) <= 0) break
        attempted.add(q.id)
        quota[area] -= 1
      }
    }
    expect(attempted.size).toBe(72)
    expect(countFreshMockRuns(attempted, "REG")).toBe(3)
  })
})

describe("buildFreshMockExam（BAR初見模試）", () => {
  const freshIds = barFreshMockQuestionSets.flatMap(({ set }) => set.questions.map((q) => q.id))

  it("初見模試用の問題をすべて解いていれば組めない", () => {
    const attempted = new Set(freshIds)
    expect(countFreshMockRuns(attempted)).toBe(0)
    expect(buildFreshMockExam(attempted)).toBeNull()
  })

  it("未解答の初見模試用の問題だけで Area 配分どおりに組む", () => {
    const runs = countFreshMockRuns(new Set())
    if (runs < 1) return // 問題を投入する前は組めない
    // 1回分を解いた扱いにすると残り回数が1減り、その問題は二度と出ない
    const first = buildFreshMockExam(new Set())!
    const firstIds = new Set(first.map((e) => e.question.id))
    expect(first).toHaveLength(MOCK_EXAM_QUESTION_COUNT)
    expect(first.every((e) => freshIds.includes(e.question.id))).toBe(true)
    const byArea = first.reduce<Record<string, number>>((acc, e) => {
      acc[e.area] = (acc[e.area] ?? 0) + 1
      return acc
    }, {})
    expect(byArea).toEqual({ I: 22, II: 20, III: 8 })
    expect(countFreshMockRuns(firstIds)).toBe(runs - 1)
    const second = buildFreshMockExam(firstIds)
    if (second) expect(second.some((e) => firstIds.has(e.question.id))).toBe(false)
  })

  it("Area 内のテーマ別出題数は未解答数に比例する（過去問の論点比率を保つ）", () => {
    if (countFreshMockRuns(new Set()) < 1) return
    const exam = buildFreshMockExam(new Set())!
    const quota: Record<string, number> = { I: 22, II: 20, III: 8 }
    for (const { set, area } of barFreshMockQuestionSets) {
      const total = barFreshMockQuestionSets
        .filter((f) => f.area === area)
        .reduce((sum, f) => sum + f.set.questions.length, 0)
      const topics = new Set(set.questions.map((q) => q.topic))
      for (const topic of topics) {
        const expected = (quota[area] * set.questions.filter((q) => q.topic === topic).length) / total
        const actual = exam.filter((e) => e.area === area && e.question.topic === topic).length
        expect(actual).toBeGreaterThanOrEqual(Math.floor(expected))
        expect(actual).toBeLessThanOrEqual(Math.ceil(expected))
      }
    }
  })
})
