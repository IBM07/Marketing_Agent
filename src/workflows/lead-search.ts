import { FatalError, RetryableError, getStepMetadata } from "workflow";
import { LLMClient, LLMUnavailableError } from "@/lib/ai/client";
import { resolveKeys } from "@/lib/keys";
import { logger } from "@/lib/logger";
import { discover, type Discovery } from "@/lib/pipeline/discovery";
import { extractPage, type PageWithLeads } from "@/lib/pipeline/extraction";
import { validatePage } from "@/lib/pipeline/validation";
import prisma from "@/lib/prisma";

/*
 * Every step takes a job ID, never a key: step inputs and outputs are stored with the run.
 * Steps may be repeated after a crash, so counters are written as totals, not increments.
 */

const PAGES_PER_STEP = 20;
const VALIDATIONS_PER_STEP = 4;

function batches<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function loadJob(jobId: string) {
  const job = await prisma.pipelineJob.findUnique({
    where: { id: jobId },
    include: { workspace: { include: { user: true } } },
  });
  if (!job) throw new FatalError(`Job ${jobId} no longer exists`);
  return { job, keys: resolveKeys(job.workspace.user) };
}

export async function leadSearch(jobId: string) {
  "use workflow";

  try {
    const found = await planAndSearch(jobId);
    if (!found.ok) {
      await failJob(jobId, found.message);
      return;
    }

    const pages: PageWithLeads[] = [];
    let read = 0;
    for (const urls of batches(found.urls, PAGES_PER_STEP)) {
      pages.push(...(await readPages(jobId, urls, found.criteria, read)));
      read += urls.length;
    }

    let left = pages.length;
    for (const batch of batches(pages, VALIDATIONS_PER_STEP)) {
      left -= batch.length;
      // Out of quota for now: the leads are saved, only their "verified" mark is missing.
      if (!(await validatePages(jobId, batch, found.criteria, left))) break;
    }

    await finishJob(jobId);
  } catch {
    await failJob(jobId, "The search stopped because of an unexpected error. Any leads found so far are saved.");
  }
}

async function planAndSearch(jobId: string): Promise<Discovery> {
  "use step";
  const { job, keys } = await loadJob(jobId);
  await prisma.pipelineJob.update({ where: { id: jobId }, data: { status: "RUNNING" } });

  try {
    const found = await discover(keys, job.prompt);
    if (found.ok) await prisma.pipelineJob.update({ where: { id: jobId }, data: { totalUrls: found.urls.length } });
    return found;
  } catch (err) {
    const { attempt, maxAttempts } = getStepMetadata();
    const known = err instanceof LLMUnavailableError;
    if (known && (err.kind === "auth" || err.kind === "no_keys")) return { ok: false, message: err.message };
    if (attempt >= maxAttempts) {
      logger.error("[LEAD_SEARCH] Discovery failed", err);
      return { ok: false, message: known ? err.message : "The web search failed. Please try again in a few minutes." };
    }
    throw new RetryableError("Discovery failed, trying again", { retryAfter: known ? "30s" : "5s" });
  }
}

async function readPages(jobId: string, urls: string[], criteria: string, alreadyRead: number): Promise<PageWithLeads[]> {
  "use step";
  const { job, keys } = await loadJob(jobId);
  const llm = new LLMClient(keys);

  const results = await Promise.all(
    urls.map((url) => extractPage(llm, { jobId, workspaceId: job.workspaceId, url, criteria }))
  );

  await prisma.pipelineJob.update({
    where: { id: jobId },
    data: {
      processedUrls: alreadyRead + urls.length,
      leadsFound: await prisma.lead.count({ where: { pipelineJobId: jobId } }),
    },
  });
  return results.filter((page): page is PageWithLeads => page !== null);
}

/** Returns false once the user's AI quota is used up, so the workflow can stop asking. */
async function validatePages(jobId: string, pages: PageWithLeads[], criteria: string, left: number): Promise<boolean> {
  "use step";
  const { keys } = await loadJob(jobId);
  const llm = new LLMClient(keys);

  try {
    for (const page of pages) {
      const decision = await validatePage(llm, page.text, page.url, criteria);
      await prisma.lead.updateMany({ where: { id: { in: page.leadIds } }, data: { isEnriched: decision.approved } });
    }
  } catch (err) {
    if (!(err instanceof LLMUnavailableError)) throw err;
    const { attempt, maxAttempts } = getStepMetadata();
    if (err.kind !== "rate_limit" || attempt >= maxAttempts) return false;
    throw new RetryableError("AI rate limit reached, waiting", { retryAfter: "60s" });
  }

  await prisma.pipelineJob.update({ where: { id: jobId }, data: { pendingValidations: left } });
  return true;
}

validatePages.maxRetries = 5;

async function finishJob(jobId: string) {
  "use step";
  await prisma.pipelineJob.updateMany({
    where: { id: jobId, status: "RUNNING" },
    data: { status: "DONE", pendingValidations: 0 },
  });
}

async function failJob(jobId: string, message: string) {
  "use step";
  await prisma.pipelineJob.updateMany({
    where: { id: jobId, status: { in: ["QUEUED", "RUNNING"] } },
    data: { status: "FAILED", errorMessage: message },
  });
}
