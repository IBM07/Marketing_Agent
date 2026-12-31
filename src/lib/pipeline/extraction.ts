import type { LLMClient } from "../ai/client";
import { logger } from "../logger";
import prisma from "../prisma";
import { isDuplicateCompany, normalizeCompanyName } from "../scraper/deduplicator";
import { MIN_EMAIL_CONFIDENCE, validateEmail } from "../scraper/email-validator";
import { extractLeadsFromUrl } from "../scraper/extractor";

export interface PageWithLeads {
  url: string;
  leadIds: string[];
  /** What the site says about itself, kept so validation need not fetch it again. */
  text: string;
}

interface Target {
  jobId: string;
  workspaceId: string;
  url: string;
  criteria: string;
}

/** Reads one page and saves the contacts on it. Safe to repeat: leads are upserted by email. */
export async function extractPage(llm: LLMClient, { jobId, workspaceId, url, criteria }: Target): Promise<PageWithLeads | null> {
  const result = await extractLeadsFromUrl(llm, url, criteria);
  if (!result || !Array.isArray(result.data?.contacts)) return null;

  const companyName = result.data.companyName || "Unknown";
  const known = (value: string | null | undefined) => (value && value !== "Unknown" ? value : undefined);
  const seenCompanies = new Set<string>();
  const leadIds: string[] = [];

  for (const contact of result.data.contacts) {
    const email = contact.email?.trim().toLowerCase();
    if (!email?.includes("@")) continue;
    if ((await validateEmail(email)).confidence < MIN_EMAIL_CONFIDENCE) continue;

    // One lead per company on a page.
    if (companyName !== "Unknown" && isDuplicateCompany(companyName, seenCompanies)) continue;
    const normalized = normalizeCompanyName(companyName);
    if (normalized && normalized !== "unknown") seenCompanies.add(normalized);

    try {
      const lead = await prisma.lead.upsert({
        where: { workspaceId_email: { workspaceId, email } },
        update: {
          companyName: known(companyName),
          prospectName: known(contact.name),
          phone: contact.phone || undefined,
          role: known(contact.role),
          pipelineJobId: jobId,
        },
        create: {
          workspaceId,
          email,
          companyName,
          prospectName: contact.name || "Prospect",
          phone: contact.phone || null,
          role: contact.role || "Unknown",
          scrapedFromUrl: result.url,
          pipelineJobId: jobId,
        },
      });
      leadIds.push(lead.id);
    } catch (err) {
      logger.error("[EXTRACTION] Could not save a lead", err);
    }
  }

  return leadIds.length > 0 ? { url: result.url, leadIds, text: result.pageText.slice(0, 8000) } : null;
}
