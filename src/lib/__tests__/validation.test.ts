import { describe, it, expect, vi } from "vitest";
import { LLMUnavailableError, type LLMClient } from "../ai/client";
import { validatePage, verifyCitation } from "../pipeline/validation";

const page = "We are a family-run\n dental clinic in East Austin.";
const vote = (passed: boolean, citation = "") => ({ passed, citations: [{ field: "f", value: true, citation, source: "", confidence: 0.8 }] });
const llm = (...answers: unknown[]) => {
  const json = vi.fn();
  answers.forEach((a) => (a instanceof Error ? json.mockRejectedValueOnce(a) : json.mockResolvedValueOnce(a)));
  return { json } as unknown as LLMClient & { json: typeof json };
};
const run = (client: LLMClient) => validatePage(client, page, "https://a.test", "dentists");

describe("validatePage", () => {
  it("approves a lead whose quote is on the page", async () => {
    const result = await run(llm(vote(true, "family-run dental clinic"), vote(false), vote(true)));
    expect(result.approved).toBe(true);
    expect(result.score).toBeCloseTo(0.8);
  });

  it("rejects a yes with an invented quote, without asking the other agents", async () => {
    const client = llm(vote(true, "award-winning clinic in Dallas"));
    expect((await run(client)).approved).toBe(false);
    expect(client.json).toHaveBeenCalledTimes(1);
  });

  it("lets the quality agent veto, but not a quality agent that failed", async () => {
    const good = vote(true, "dental clinic");
    expect((await run(llm(good, vote(false), vote(false)))).approved).toBe(false);
    expect((await run(llm(good, vote(false), new LLMUnavailableError("other")))).approved).toBe(true);
  });

  it("passes a rate limit on, so the step can wait and try again", async () => {
    await expect(run(llm(new LLMUnavailableError("rate_limit")))).rejects.toMatchObject({ kind: "rate_limit" });
  });
});

describe("verifyCitation", () => {
  it("ignores typography, but not wording", () => {
    const text = "**Tech Ridge** is a local, family-owned office. We're here since 2011.";
    expect(verifyCitation("a local, family\u2011owned office", text)).toBe(true);
    expect(verifyCitation("We\u2019re here since 2011", text)).toBe(true);
    expect(verifyCitation("a local, award-winning office", text)).toBe(false);
    expect(verifyCitation("...", text)).toBe(false);
  });
});
