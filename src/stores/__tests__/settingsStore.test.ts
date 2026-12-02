import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSettingsStore } from "../settingsStore"

const localDates = { FAR: "2026-07-31", AUD: "", REG: "2026-12-27", BAR: "2026-10-28" }

function stubResponse(examDates: Record<string, string | null>): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ id: "remote-page", examDates }), { status: 200 }))
  )
}

describe("fetchFromNotion", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined)
    useSettingsStore.setState({ examDates: { ...localDates }, notionPageId: null })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("Notion側の試験日が全て空なら、ローカルの試験日を残す", async () => {
    stubResponse({ FAR: null, AUD: null, REG: null, BAR: null })
    await useSettingsStore.getState().fetchFromNotion()
    expect(useSettingsStore.getState().examDates).toEqual(localDates)
    expect(useSettingsStore.getState().notionPageId).toBe("remote-page")
  })

  it("全て空のページを引いても、既に持つ同期先は差し替えない", async () => {
    useSettingsStore.setState({ notionPageId: "known-page" })
    stubResponse({ FAR: null, AUD: null, REG: null, BAR: null })
    await useSettingsStore.getState().fetchFromNotion()
    expect(useSettingsStore.getState().notionPageId).toBe("known-page")
  })

  it("試験日が1つでもあれば、Notion側の値を反映する", async () => {
    stubResponse({ FAR: null, AUD: null, REG: "2027-01-08", BAR: null })
    await useSettingsStore.getState().fetchFromNotion()
    expect(useSettingsStore.getState().examDates.REG).toBe("2027-01-08")
  })
})
