import { GoogleGenAI } from "@google/genai";
import { logger } from "../logger";
import type { ProviderKeys } from "../keys";

export interface Contact {
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
}

export interface LeadExtractionPayload {
  contacts: Contact[];
  companyName: string;
  summary: string;
}

type Failure = "auth" | "rate_limit" | "other";

/** Every configured provider failed. `kind` tells the caller whether waiting could help. */
export class LLMUnavailableError extends Error {
  constructor(public kind: Failure | "no_keys") {
    super(
      {
        no_keys: "No AI key is set. Add a Cerebras, Groq or Gemini key in Settings.",
        auth: "Your AI key was rejected or has no credit left. Check it in Settings, or add another provider.",
        rate_limit: "Your AI provider's rate limit was reached. Wait a while, or add a second provider in Settings.",
        other: "The AI providers did not respond. Try again in a few minutes.",
      }[kind]
    );
    this.name = "LLMUnavailableError";
  }
}

class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

export interface CompleteOptions {
  temperature?: number;
  timeoutMs?: number;
}

type Call = (key: string, system: string, user: string, options: Required<CompleteOptions>) => Promise<string>;

/** Cerebras and Groq both speak the OpenAI chat format. */
function openAiCompatible(url: string, model: string): Call {
  return async (key, system, user, { temperature, timeoutMs }) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
        temperature,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new HttpError(res.status);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? "";
  };
}

const callGemini: Call = async (key, system, user, { temperature, timeoutMs }) => {
  const ai = new GoogleGenAI({ apiKey: key, httpOptions: { timeout: timeoutMs } });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: user,
    config: { systemInstruction: system, responseMimeType: "application/json", temperature },
  });
  return response.text ?? "";
};

function classify(err: unknown): Failure {
  const status = (err as { status?: number })?.status;
  if (status === 429) return "rate_limit";
  if (status === 401 || status === 402 || status === 403) return "auth";
  // Gemini reports a bad key as a 400.
  if (status === 400 && /api key/i.test(String((err as Error).message))) return "auth";
  return "other";
}

function shuffled<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

/** Asks for JSON, trying Cerebras, then Groq, then Gemini, with up to three keys each. */
export class LLMClient {
  constructor(private keys: Pick<ProviderKeys, "cerebras" | "groq" | "gemini">) {}

  async json<T>(system: string, user: string, options: CompleteOptions = {}): Promise<T> {
    const settings = { temperature: 0.1, timeoutMs: 45_000, ...options };
    const providers: { name: string; keys: string[]; call: Call }[] = [
      {
        name: "Cerebras",
        keys: this.keys.cerebras,
        call: openAiCompatible("https://api.cerebras.ai/v1/chat/completions", process.env.CEREBRAS_MODEL || "gpt-oss-120b"),
      },
      {
        name: "Groq",
        keys: this.keys.groq,
        call: openAiCompatible("https://api.groq.com/openai/v1/chat/completions", process.env.GROQ_MODEL || "openai/gpt-oss-120b"),
      },
      { name: "Gemini", keys: this.keys.gemini, call: callGemini },
    ];

    const failures: Failure[] = [];
    for (const provider of providers) {
      for (const key of shuffled(provider.keys).slice(0, 3)) {
        try {
          const parsed = JSON.parse(await provider.call(key, system, user, settings));
          if (parsed && typeof parsed === "object") return parsed as T;
          throw new Error("The answer was not a JSON object");
        } catch (err) {
          const kind = classify(err);
          failures.push(kind);
          // Provider errors can quote part of a key, so only the kind is logged.
          logger.warn(`[AI] ${provider.name} failed`, { kind, status: (err as { status?: number })?.status });
        }
      }
    }

    if (failures.length === 0) throw new LLMUnavailableError("no_keys");
    // Waiting helps if any provider was only rate limited.
    if (failures.includes("rate_limit")) throw new LLMUnavailableError("rate_limit");
    throw new LLMUnavailableError(failures.every((f) => f === "auth") ? "auth" : "other");
  }
}
