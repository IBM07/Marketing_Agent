import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { start } from "workflow/api";
import { z } from "zod";
import { apiHandler } from "@/lib/api-handler";
import { AppError, UnauthorizedError, ValidationError } from "@/lib/errors";
import { missingForSearch, resolveKeys } from "@/lib/keys";
import { logger } from "@/lib/logger";
import { createSearchJob } from "@/lib/pipeline/jobs";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspace } from "@/lib/workspace";
import { leadSearch } from "@/workflows/lead-search";

const BodySchema = z.object({ prompt: z.string().trim().min(3).max(500) });

/**
 * POST /api/agent
 *
 * Starts a lead search and returns its job ID at once. The search runs as a workflow, so it
 * carries on when the browser is closed. Poll GET /api/agent/status?jobId=xxx for progress.
 */
export const POST = apiHandler(async (req: Request) => {
  const { userId } = await auth();
  if (!userId) throw new UnauthorizedError();

  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) throw new ValidationError("Describe who you want to reach in 3 to 500 characters.");

  const { user, workspace } = await getOrCreateWorkspace(userId);
  const missing = missingForSearch(resolveKeys(user));
  if (missing) throw new AppError(400, missing, "KEYS_MISSING");

  const job = await createSearchJob(workspace.id, body.data.prompt);
  try {
    await start(leadSearch, [job.id]);
  } catch (err) {
    logger.error("[AGENT] Could not start the search", err);
    await prisma.pipelineJob.update({
      where: { id: job.id },
      data: { status: "FAILED", errorMessage: "The search could not be started." },
    });
    throw new AppError(503, "The search could not be started. Please try again in a few minutes.", "START_FAILED");
  }

  return NextResponse.json({ success: true, jobId: job.id, status: "queued" });
});
