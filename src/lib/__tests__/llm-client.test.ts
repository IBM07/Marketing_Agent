import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { LLMClient } from "../ai/client";

const fetchMock = vi.fn();
const answer = (content: string) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });
const failure = (status: number) => ({ ok: false, status });

describe("LLMClient", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses Cerebras first and stops there when it answers", async () => {
    fetchMock.mockResolvedValue(answer('{"a":1}'));
    expect(await new LLMClient({ cerebras: ["c"], groq: ["g"], gemini: [] }).json("s", "u")).toEqual({ a: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain("cerebras");
  });

  it("falls back to Groq, with the key that belongs to Groq", async () => {
    fetchMock.mockResolvedValueOnce(failure(500)).mockResolvedValueOnce(answer('{"a":2}'));
    expect(await new LLMClient({ cerebras: ["c"], groq: ["g"], gemini: [] }).json("s", "u")).toEqual({ a: 2 });
    expect(fetchMock.mock.calls[1][0]).toContain("groq");
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer g");
  });

  it.each([
    ["rate_limit", [429, 401]],
    ["auth", [401, 403]],
    ["other", [500, 401]],
  ])("reports %s", async (kind, statuses) => {
    fetchMock.mockResolvedValueOnce(failure(statuses[0])).mockResolvedValueOnce(failure(statuses[1]));
    await expect(new LLMClient({ cerebras: ["c"], groq: ["g"], gemini: [] }).json("s", "u")).rejects.toMatchObject({ kind });
  });

  it("says so when there is no key at all", async () => {
    await expect(new LLMClient({ cerebras: [], groq: [], gemini: [] }).json("s", "u")).rejects.toMatchObject({ kind: "no_keys" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
