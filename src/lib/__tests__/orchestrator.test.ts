import { describe, it, expect, vi } from "vitest";
import type { LLMClient } from "../ai/client";
import { createAgentPlan } from "../agent/orchestrator";

const answering = (answer: unknown) => ({ json: vi.fn().mockResolvedValue(answer) }) as unknown as LLMClient;

describe("createAgentPlan", () => {
  it("returns the queries and criteria the model planned", async () => {
    const plan = await createAgentPlan(answering({ searchQueries: ["dentists Austin"], targetCriteria: "emails" }), "Dentists in Austin");
    expect(plan).toEqual({ searchQueries: ["dentists Austin"], targetCriteria: "emails" });
  });

  it("returns no queries when the model refuses a nonsensical prompt", async () => {
    const plan = await createAgentPlan(answering({ searchQueries: [], targetCriteria: "" }), "Unicorns on Mars");
    expect(plan.searchQueries).toEqual([]);
  });

  it("survives a malformed plan and never runs more than seven searches", async () => {
    expect(await createAgentPlan(answering({ searchQueries: "dentists" }), "x")).toEqual({ searchQueries: [], targetCriteria: "" });
    const many = await createAgentPlan(answering({ searchQueries: Array(20).fill("q") }), "x");
    expect(many.searchQueries).toHaveLength(7);
  });
});
