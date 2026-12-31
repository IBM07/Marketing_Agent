import { AppError } from "../errors";
import prisma from "../prisma";

/** A job that has not moved for this long was lost, and must not block its owner for ever. */
const STALE_AFTER_MS = 30 * 60 * 1000;

export function dailySearchLimit(): number {
  const parsed = parseInt(process.env.DAILY_SEARCH_LIMIT ?? "", 10);
  return parsed > 0 ? parsed : 5;
}

/** Creates a job, allowing one running search and a few searches a day per workspace. */
export async function createSearchJob(workspaceId: string, prompt: string) {
  return prisma.$transaction(async (tx) => {
    // Locking the workspace row makes two simultaneous requests take turns here.
    await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;

    await tx.pipelineJob.updateMany({
      where: {
        workspaceId,
        status: { in: ["QUEUED", "RUNNING"] },
        updatedAt: { lt: new Date(Date.now() - STALE_AFTER_MS) },
      },
      data: { status: "FAILED", errorMessage: "The search stopped responding. Please start it again." },
    });

    const running = await tx.pipelineJob.count({ where: { workspaceId, status: { in: ["QUEUED", "RUNNING"] } } });
    if (running > 0) {
      throw new AppError(409, "A search is already running. Wait for it to finish before starting another.", "SEARCH_RUNNING");
    }

    const today = await tx.pipelineJob.count({
      where: {
        workspaceId,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        totalUrls: { gt: 0 }, // A search that never found a page to read costs nobody a turn.
      },
    });
    const limit = dailySearchLimit();
    if (today >= limit) {
      throw new AppError(429, `You can run ${limit} searches in 24 hours. Please try again later.`, "DAILY_SEARCH_LIMIT");
    }

    return tx.pipelineJob.create({ data: { workspaceId, prompt, status: "QUEUED" } });
  });
}
