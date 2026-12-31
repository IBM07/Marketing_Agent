import type { User } from "@prisma/client";
import { decrypt } from "./security";
import { logger } from "./logger";

/** Columns on User that hold an encrypted search or AI key. */
export const KEY_FIELDS = ["serperApiKey", "cerebrasApiKey", "groqApiKey", "geminiApiKey"] as const;
export type KeyField = (typeof KEY_FIELDS)[number];

export interface ProviderKeys {
  serper: string | null;
  cerebras: string[];
  groq: string[];
  gemini: string[];
}

function pool(plural: string, single: string): string[] {
  const many = (process.env[plural] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  if (many.length > 0) return many;
  const one = process.env[single]?.trim();
  return one ? [one] : [];
}

function own(user: Pick<User, KeyField>, field: KeyField): string | null {
  const stored = user[field];
  if (!stored) return null;
  try {
    return decrypt(stored);
  } catch (err) {
    logger.error(`[KEYS] Could not decrypt ${field}`, err);
    return null;
  }
}

/**
 * A user's own key always wins. Server variables are only a fallback for people who
 * self-host: the public deployment sets none, so nobody runs on somebody else's key.
 */
export function resolveKeys(user: Pick<User, KeyField>): ProviderKeys {
  const ownOr = (field: KeyField, fallback: string[]) => {
    const key = own(user, field);
    return key ? [key] : fallback;
  };
  return {
    serper: own(user, "serperApiKey") || process.env.SERPER_API_KEY?.trim() || null,
    cerebras: ownOr("cerebrasApiKey", pool("CEREBRAS_API_KEYS", "CEREBRAS_API_KEY")),
    groq: ownOr("groqApiKey", pool("GROQ_API_KEYS", "GROQ_API_KEY")),
    gemini: ownOr("geminiApiKey", pool("GEMINI_API_KEYS", "GEMINI_API_KEY")),
  };
}

export function hasAiKey(keys: ProviderKeys): boolean {
  return keys.cerebras.length + keys.groq.length + keys.gemini.length > 0;
}

/** What is missing before a lead search can run, as a sentence for the user. Null when nothing is. */
export function missingForSearch(keys: ProviderKeys): string | null {
  const missing = [
    !keys.serper && "a Serper key",
    !hasAiKey(keys) && "one AI key (Cerebras, Groq or Gemini)",
  ].filter(Boolean);
  return missing.length > 0 ? `Add ${missing.join(" and ")} in Settings before searching.` : null;
}
