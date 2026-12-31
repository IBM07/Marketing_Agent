import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { apiHandler } from "@/lib/api-handler";
import { NotFoundError, RateLimitError, UnauthorizedError } from "@/lib/errors";
import { refreshStatuses } from "@/lib/mail/status";
import prisma from "@/lib/prisma";
import { rateLimiter } from "@/lib/rate-limit";

/** POST /api/campaigns/:id/refresh asks Resend for the latest delivery reports of one campaign. */
export const POST = apiHandler(async (_req: Request, context: unknown) => {
  const { id } = await (context as { params: Promise<{ id: string }> }).params;
  const { userId } = await auth();
  if (!userId) throw new UnauthorizedError();

  const campaign = await prisma.campaign.findFirst({
    where: { id, deletedAt: null, workspace: { user: { clerkId: userId } } },
    select: { id: true },
  });
  if (!campaign) throw new NotFoundError("Campaign not found");
  if (!rateLimiter.check(`refresh:${userId}`, 3, 60000).success) throw new RateLimitError();

  return NextResponse.json({ updated: await refreshStatuses({ campaignId: id, limit: 100 }) });
});
