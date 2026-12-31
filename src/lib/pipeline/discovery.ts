import { createAgentPlan } from "../agent/orchestrator";
import { LLMClient, LLMUnavailableError } from "../ai/client";
import { missingForSearch, type ProviderKeys } from "../keys";
import { logger } from "../logger";
import { searchWeb, SerperKeyError } from "../scraper/search";

const MAX_PAGES = 200;

/**
 * Score a URL by how likely it is to contain contact information.
 * Higher score = better URL to scrape for a given domain.
 */
function scoreUrlForContact(url: string): number {
  const path = url.toLowerCase();
  if (/\/contact/i.test(path)) return 100;
  if (/\/about/i.test(path)) return 80;
  if (/\/team/i.test(path)) return 70;
  if (/\/staff/i.test(path)) return 65;
  if (/\/people/i.test(path)) return 60;
  if (/\/leadership/i.test(path)) return 55;
  if (/\/our-team/i.test(path)) return 50;
  // Homepage or other paths get the lowest score
  return 10;
}

/**
 * Extract the root domain from a URL, stripping `www.` prefix.
 * Example: "https://www.acme.com/contact" → "acme.com"
 */
function extractRootDomain(url: string): string {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return hostname.replace(/^www\./, "");
  } catch {
    // If URL parsing fails, return the raw string as-is
    return url;
  }
}

/**
 * Deduplicates URLs at the domain level.
 * Groups by root domain and keeps only the highest-scoring URL per domain.
 *
 * @returns The deduplicated URL list
 */
export function deduplicateByDomain(urls: string[]): string[] {
  const domainMap = new Map<string, { url: string; score: number }>();

  for (const url of urls) {
    const domain = extractRootDomain(url);
    const score = scoreUrlForContact(url);
    const existing = domainMap.get(domain);

    if (!existing || score > existing.score) {
      domainMap.set(domain, { url, score });
    }
  }

  return Array.from(domainMap.values()).map((entry) => entry.url);
}

/** One cheap call that stops fictional or meaningless prompts before they spend search credits. */
async function promptProblem(llm: LLMClient, prompt: string): Promise<string | null> {
  const system = `You are a strict input validator for a B2B lead generation tool.
Your ONLY job: decide if the user's prompt describes a REAL, existing type of business, service, or professional that can be found on the internet today.

Rules:
- Return { "valid": true } if the prompt describes real businesses (e.g. "digital marketing agencies in NYC", "SaaS founders", "plumbers in London").
- Return { "valid": false, "reason": "..." } if the prompt is:
  * Fictional or impossible (e.g. "unicorns on Mars", "time-traveling accountants")
  * Pure gibberish or random characters (e.g. "sdkfjsdfsd asdf")
  * Not about finding businesses or professionals at all (e.g. "tell me a joke", "what is the weather")
- Be LENIENT with real-world prompts. If it describes ANY real industry, location, or profession, return valid: true.
- Be STRICT with clearly fake/impossible prompts. If the core subject doesn't exist in reality, return valid: false.
- Return ONLY valid JSON. No explanation outside the JSON.`;

  try {
    const verdict = await llm.json<{ valid?: boolean; reason?: string }>(system, prompt);
    if (verdict.valid !== false) return null;
    return verdict.reason || "The prompt does not describe a real business type or service.";
  } catch (err) {
    // A real prompt is never blocked because one answer came back malformed.
    if (err instanceof LLMUnavailableError && err.kind === "other") return null;
    throw err;
  }
}

export type Discovery = { ok: true; urls: string[]; criteria: string } | { ok: false; message: string };

/** Turns a prompt into the list of pages worth reading. `ok: false` means trying again cannot help. */
export async function discover(keys: ProviderKeys, prompt: string): Promise<Discovery> {
  const missing = missingForSearch(keys);
  if (missing || !keys.serper) return { ok: false, message: missing ?? "Add a Serper key in Settings." };

  const llm = new LLMClient(keys);
  const problem = await promptProblem(llm, prompt);
  if (problem) return { ok: false, message: `Invalid prompt: ${problem}` };

  const plan = await createAgentPlan(llm, prompt);
  if (plan.searchQueries.length === 0) {
    return { ok: false, message: "Could not plan a search for this prompt. Try a specific, real business type and location." };
  }

  const found = new Set<string>();
  let failed = 0;
  for (const query of plan.searchQueries) {
    try {
      (await searchWeb(keys.serper, query, 100)).forEach((url) => found.add(url));
    } catch (err) {
      if (err instanceof SerperKeyError) return { ok: false, message: err.message };
      failed++;
      logger.warn("[DISCOVERY] A search query failed", { reason: String(err) });
    }
  }
  if (failed === plan.searchQueries.length) throw new Error("Every search query failed");

  const urls = deduplicateByDomain(Array.from(found)).slice(0, MAX_PAGES);
  if (urls.length === 0) {
    return { ok: false, message: "No pages were found for this prompt. Try broadening your search." };
  }
  return { ok: true, urls, criteria: plan.targetCriteria };
}
