import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { missingForSearch, resolveKeys } from "../keys";
import { encrypt } from "../security";

const nobody = { serperApiKey: null, cerebrasApiKey: null, groqApiKey: null, geminiApiKey: null };

describe("resolveKeys", () => {
  beforeEach(() => {
    vi.stubEnv("ENCRYPTION_KEY", "0".repeat(64));
    for (const name of ["SERPER_API_KEY", "CEREBRAS_API_KEY", "CEREBRAS_API_KEYS", "GROQ_API_KEY", "GROQ_API_KEYS", "GEMINI_API_KEY", "GEMINI_API_KEYS"]) vi.stubEnv(name, "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("gives a user without keys nothing when the server has none", () => {
    const keys = resolveKeys(nobody);
    expect(keys).toEqual({ serper: null, cerebras: [], groq: [], gemini: [] });
    expect(missingForSearch(keys)).toContain("Serper");
    expect(missingForSearch(keys)).toContain("AI key");
  });

  it("prefers the user's own key to the server's", () => {
    vi.stubEnv("GROQ_API_KEYS", "server1, server2");
    vi.stubEnv("SERPER_API_KEY", "server");
    expect(resolveKeys(nobody)).toMatchObject({ groq: ["server1", "server2"], serper: "server" });
    const own = resolveKeys({ ...nobody, groqApiKey: encrypt("mine"), serperApiKey: encrypt("mine-too") });
    expect(own).toMatchObject({ groq: ["mine"], serper: "mine-too" });
    expect(missingForSearch(own)).toBeNull();
  });
});
