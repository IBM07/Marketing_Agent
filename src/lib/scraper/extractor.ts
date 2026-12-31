import * as cheerio from "cheerio";
import { NodeHtmlMarkdown } from "node-html-markdown";
import { extractContactSegments } from "./filter";
import { regexExtractContacts, decodeCfEmails } from "./regex-extractor";
import type { LLMClient, LeadExtractionPayload } from "../ai/client";
import { logger } from "../logger";

// ---------------------------------------------------------------------------
// Browserless fallback — fetches JS-rendered HTML via a headless Chromium
// instance (Browserless v2: ghcr.io/browserless/chromium).
// Returns raw HTML string on success, null if Browserless is not configured
// or the request fails for any reason.
// API reference: https://docs.browserless.io/rest-apis/content
// ---------------------------------------------------------------------------
async function fetchWithBrowserless(url: string): Promise<string | null> {
  const browserlessUrl = process.env.BROWSERLESS_URL;
  if (!browserlessUrl) return null;

  try {
    logger.info(`[BROWSERLESS] Attempting JS-render for ${url}`);
    // Browserless v2 uses /chromium/content (v1 used /content)
    const response = await fetch(`${browserlessUrl}/chromium/content`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        waitForTimeout: 2000,  // v2 uses waitForTimeout, not waitFor
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      logger.warn(`[BROWSERLESS] HTTP ${response.status} for ${url} — skipping`);
      return null;
    }

    const html = await response.text();
    logger.info(`[BROWSERLESS] Successfully fetched ${url} (${html.length} bytes)`);
    return html;
  } catch (err) {
    logger.warn(`[BROWSERLESS] Failed for ${url}:`, err instanceof Error ? err : new Error(String(err)));
    return null;
  }
}

/** HTML tags whose content is always noise — never contains lead data. */
const NOISE_SELECTORS = [
  "script",
  "style",
  "noscript",
  "iframe",
  "svg",
  "img",
  "video",
  "audio",
  "canvas",
  "figure",
  "picture",
  "source",
  "track",
  "nav",
  "[class*='cookie']",
  "[class*='banner']",
  "[class*='popup']",
  "[class*='modal']",
  "[id*='cookie']",
  "[id*='banner']",
  "[id*='popup']",
  "[id*='modal']",
];

const CONTACT_LINK = /contact|get[-_ ]?in[-_ ]?touch|reach[-_ ]?us|impressum|kontakt/i;
const ABOUT_LINK = /about|team/i;

/** "name [at] site [dot] com" and similar. Only these need a model to read. */
const OBFUSCATED_EMAIL = /[\w.+-]+\s*(?:[[({]\s*(?:at|@)\s*[\])}]|\sat\s)\s*[\w-]+\s*(?:[[({]\s*(?:dot|\.)\s*[\])}]|\sdot\s|\.)\s*[a-z]{2,}/i;

interface Page {
  /** The whole page as text, for judging what the business is. */
  text: string;
  /** Only the lines that look like contact details. */
  contactText: string;
  /** Pages of the same site that may hold an email address, best first. */
  contactLinks: string[];
}

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "").toLowerCase();

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        // Appear as a regular browser to avoid bot-detection rejections
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      logger.warn(`[EXTRACTION] HTTP ${response.status} for ${url} — skipping`);
      return null;
    }
    if (!(response.headers.get("content-type") ?? "").includes("text/html")) return null;
    return await response.text();
  } catch (error) {
    logger.warn(`[EXTRACTION] Could not fetch ${url}`, { reason: error instanceof Error ? error.name : "unknown" });
    return null;
  }
}

/** Turns HTML into text, keeping headers and footers: small businesses put their email there. */
export function readHtml(html: string, url: string): Page {
  const $ = cheerio.load(decodeCfEmails(html));

  const mailto = new Set<string>();
  const links = new Map<string, number>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    if (/^mailto:/i.test(href)) {
      const address = href.slice(7).split("?")[0];
      try {
        mailto.add(decodeURIComponent(address).trim());
      } catch {
        mailto.add(address.trim());
      }
      return;
    }
    const label = `${$(el).text()} ${href}`;
    const rank = CONTACT_LINK.test(label) ? 0 : ABOUT_LINK.test(label) ? 1 : -1;
    if (rank < 0) return;
    try {
      const target = new URL(href, url);
      target.hash = "";
      if (/^https?:$/.test(target.protocol) && hostOf(target.href) === hostOf(url) && target.href !== url && !links.has(target.href)) {
        links.set(target.href, rank);
      }
    } catch {
      // Not a usable link
    }
  });

  const intro = [$("title").first().text(), $("meta[name='description']").attr("content")].filter(Boolean).join("\n");
  $(NOISE_SELECTORS.join(", ")).remove();
  // Markdown escapes signs such as _ and [, which would break addresses like john_doe@site.com.
  const body = NodeHtmlMarkdown.translate($("body").html() ?? $.html()).replace(/\\([^\w\s]|_)/g, "$1");

  return {
    text: `${intro}\n${body}`.trim(),
    contactText: [...mailto, extractContactSegments(body)].join("\n").trim(),
    contactLinks: [...links].sort((a, b) => a[1] - b[1]).map(([link]) => link),
  };
}

/** Addresses on the site's own domain come first: others often belong to a web designer or a partner. */
function ownDomainFirst(emails: string[], url: string): string[] {
  const own = (email: string) => (hostOf(url).endsWith(email.split("@")[1]) ? 0 : 1);
  return [...emails].sort((a, b) => own(a) - own(b));
}

export interface ExtractedPage {
  data: LeadExtractionPayload;
  /** Where the contact details were found. */
  url: string;
  /** What the site says about itself, for checking the lead. */
  pageText: string;
}

/**
 * Looks for an email address on a page and, if there is none, on the site's contact and
 * about pages. Pattern matching does the work; a model is asked only to read addresses
 * that are written out to hide them from programs.
 */
export async function extractLeadsFromUrl(llm: LLMClient, url: string, instruction?: string): Promise<ExtractedPage | null> {
  try {
    const html = await fetchHtml(url);
    let first = html ? readHtml(html, url) : null;
    if (!first || first.contactText.length < 50) {
      const rendered = await fetchWithBrowserless(url);
      if (rendered) first = readHtml(rendered, url);
    }
    if (!first) return null;

    const pages = [{ url, page: first }];
    if (!regexExtractContacts(first.contactText).foundContacts) {
      for (const link of first.contactLinks.slice(0, 2)) {
        const more = await fetchHtml(link);
        if (!more) continue;
        const page = readHtml(more, link);
        pages.push({ url: link, page });
        if (regexExtractContacts(page.contactText).foundContacts) break;
      }
    }

    // The first page leads, because it says most about what the business is.
    const pageText = pages.map(({ page }) => page.text.slice(0, 6000)).join("\n\n");

    for (const { url: source, page } of pages) {
      const { emails, phones } = regexExtractContacts(page.contactText);
      if (emails.length === 0) continue;
      const contacts = ownDomainFirst(emails, source).map((email, i) => ({
        name: "Unknown",
        email,
        phone: i === 0 ? phones[0] ?? null : null,
        role: "Unknown",
      }));
      return { data: { companyName: hostOf(source), summary: "", contacts }, url: source, pageText };
    }

    const hidden = pages.find(({ page }) => OBFUSCATED_EMAIL.test(page.contactText));
    if (!hidden) return null;

    const structurePrompt = `
      You are an elite B2B data extraction agent. Parse the following unstructured markdown text and extract all leads matching the instruction.

      Instruction: "${instruction || "Isolate all founders, executive leads, and distinct business contact emails."}"

      RULES:
      - Email addresses may be written out, such as "name [at] site [dot] com". Return them in normal form.
      - If you find an email but no name, use "Unknown" as the name.
      - If you find an email but no role, use "Unknown" as the role.
      - Do NOT invent or hallucinate emails that are not in the text.
      - Return an empty contacts array if there are genuinely no emails in the text.

      Output format must strictly match this exact JSON schema:
      {
        "companyName": "Standard Company Name or Unknown",
        "summary": "A concise one-sentence description of what this company does.",
        "contacts": [
          {
            "name": "Full Name",
            "email": "Valid email address (or null if not found)",
            "phone": "Phone number (or null if not found)",
            "role": "Exact role title (or Unknown)"
          }
        ]
      }
    `;
    const data = await llm.json<LeadExtractionPayload>(structurePrompt, hidden.page.contactText.slice(0, 8000));
    return { data, url: hidden.url, pageText };
  } catch (error: unknown) {
    logger.error(`[EXTRACTION_ERROR] Failed on ${url}:`, error);
    return null;
  }
}
