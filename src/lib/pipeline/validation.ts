import { LLMUnavailableError, type LLMClient } from "../ai/client";

interface Citation {
  field: string;
  value: boolean;
  citation: string;
  source: string;
  confidence: number;
}

interface AgentVote {
  passed: boolean;
  citations: Citation[];
}

/** Guards against made-up quotes: a citation only counts if the page really contains it. */
export function verifyCitation(citation: string, sourceText: string): boolean {
  // Words only: models retype dashes and quote marks, and the page text carries Markdown signs.
  const words = (text: string) => ` ${(text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(" ")} `;
  const quote = words(String(citation ?? ""));
  return quote.trim().length > 0 && words(sourceText).includes(quote);
}

async function vote(llm: LLMClient, system: string, user: string, sourceText: string): Promise<AgentVote> {
  const raw = await llm.json<AgentVote>(system, user);
  if (!Array.isArray(raw.citations)) throw new Error("The agent returned an invalid vote");
  return {
    passed: raw.passed === true,
    citations: raw.citations.map((c) => ({ ...c, value: !!c.value && verifyCitation(c.citation, sourceText) })),
  };
}

function runCriteriaAgent(
  llm: LLMClient,
  sourceText: string,
  sourceUrl: string,
  userCriteria: string
): Promise<AgentVote> {
  const system = `You are a strict B2B lead validator — Criteria Agent.
Your job: decide whether the text is the website of a business the user is looking for.
Rules:
- The kind of business must match. If the user names a place, the business must be in or serve that place.
- Directories, articles, marketplaces and lists of other businesses do not match.
- Ignore wishes the text says nothing about, unless the text contradicts them.
- Provide one exact verbatim quote from the text, 5 to 25 words in a row, to support your decision.
- If no supporting quote exists in the text, set value: false.
- Return ONLY valid JSON matching the schema exactly.`;

  const user = `The user is looking for: ${userCriteria}

Source URL: ${sourceUrl}
Source Text:
${sourceText.slice(0, 6000)}

Respond with this JSON:
{
  "agentId": "criteria",
  "passed": true or false,
  "citations": [
    {
      "field": "criteria_match",
      "value": true or false,
      "citation": "exact verbatim quote from source text, or empty string if none",
      "source": "${sourceUrl}",
      "confidence": 0.0 to 1.0
    }
  ]
}`;

  return vote(llm, system, user, sourceText);
}

function runIntentAgent(
  llm: LLMClient,
  sourceText: string,
  sourceUrl: string
): Promise<AgentVote> {
  const system = `You are a B2B lead validator — Intent Agent.
Your job: identify buying signals (hiring, funding round, product launch, expansion).
Rules:
- Provide exact verbatim quote if you find a signal.
- If no signal found, that is fine — set passed: false and leave citation empty.
- Return ONLY valid JSON.`;

  const user = `Source URL: ${sourceUrl}
Source Text:
${sourceText.slice(0, 3000)}

Respond with this JSON:
{
  "agentId": "intent",
  "passed": true or false,
  "citations": [
    {
      "field": "buying_signal",
      "value": true or false,
      "citation": "exact verbatim quote or empty string",
      "source": "${sourceUrl}",
      "confidence": 0.0 to 1.0
    }
  ]
}`;

  return vote(llm, system, user, sourceText);
}

function runQualityAgent(
  llm: LLMClient,
  sourceText: string,
  sourceUrl: string
): Promise<AgentVote> {
  const system = `You are a B2B lead validator — Quality Agent.
Your job: detect red flags (company shutdown, acquired/merged, zombie site with no activity, generic directory page).
Rules:
- Set passed: true if the company appears legitimate and active.
- Set passed: false and provide a citation if there is a disqualifying red flag.
- Return ONLY valid JSON.`;

  const user = `Source URL: ${sourceUrl}
Source Text:
${sourceText.slice(0, 3000)}

Respond with this JSON:
{
  "agentId": "quality",
  "passed": true or false,
  "citations": [
    {
      "field": "quality_flag",
      "value": true or false,
      "citation": "exact verbatim quote describing the red flag, or empty string if none",
      "source": "${sourceUrl}",
      "confidence": 0.0 to 1.0
    }
  ]
}`;

  return vote(llm, system, user, sourceText);
}

export interface Decision {
  approved: boolean;
  score: number;
}

/**
 * Three agents, one after another to go easy on rate limits. Criteria and Quality are the
 * gate; Intent only adds to the score. A page that fails Criteria stops there, because the
 * other two votes could not change the outcome.
 *
 * Throws only on a rate limit or a rejected key, so the caller can wait or stop.
 */
export async function validatePage(
  llm: LLMClient,
  sourceText: string,
  sourceUrl: string,
  criteria: string
): Promise<Decision> {
  const attempt = (agent: Promise<AgentVote>) =>
    agent.catch((err) => {
      if (err instanceof LLMUnavailableError && err.kind !== "other") throw err;
      return null; // One bad answer costs one vote, not the whole search
    });

  const criteriaVote = await attempt(runCriteriaAgent(llm, sourceText, sourceUrl, criteria));
  // No quote, no verdict: a yes without a real quote from the page counts as a no.
  if (!criteriaVote?.passed || !criteriaVote.citations.some((c) => c.value)) return { approved: false, score: 0 };

  const intentVote = await attempt(runIntentAgent(llm, sourceText, sourceUrl));
  const qualityVote = await attempt(runQualityAgent(llm, sourceText, sourceUrl));

  const verified = [criteriaVote, intentVote, qualityVote].flatMap((v) => v?.citations ?? []).filter((c) => c.value);
  const base = verified.length > 0 ? verified.reduce((sum, c) => sum + c.confidence, 0) / verified.length : 0;
  return {
    approved: qualityVote ? qualityVote.passed : true,
    score: Math.min(1, base + (intentVote?.passed ? 0.15 : 0)),
  };
}
