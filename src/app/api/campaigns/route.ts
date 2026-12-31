import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { rateLimiter } from "@/lib/rate-limit";
import { apiHandler } from "@/lib/api-handler";
import { UnauthorizedError, NotFoundError, RateLimitError, ValidationError } from "@/lib/errors";
import { getOrCreateWorkspace } from "@/lib/workspace";
import { SENT_STATUSES } from "@/lib/email-status";

const CampaignSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  goal: z.string().max(2000, "Goal must be less than 2000 characters").optional(),
  targetAudience: z.string().max(2000, "Target audience must be less than 2000 characters").optional(),
});

const UpdateCampaignSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "PAUSED", "PARTIAL"]).optional(),
  name: z.string().max(100).optional(),
  goal: z.string().max(2000).optional(),
  targetAudience: z.string().max(2000).optional(),
});


export const GET = apiHandler(async (req: Request) => {
  const { userId } = await auth();

  if (!userId) {
    throw new UnauthorizedError();
  }

  const { workspace } = await getOrCreateWorkspace(userId);

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
  const limit = Math.max(1, parseInt(searchParams.get("limit") || "20"));
  const skip = (page - 1) * limit;

  const campaigns = await prisma.campaign.findMany({
    where: { 
      workspaceId: workspace.id,
      deletedAt: null,
    },
    orderBy: { createdAt: "desc" },
    skip,
    take: limit,
  });

  const total = await prisma.campaign.count({
    where: { 
      workspaceId: workspace.id,
      deletedAt: null,
    },
  });

  // Real send progress per campaign, from one grouped query.
  const ids = campaigns.map((c) => c.id);
  const grouped = ids.length
    ? await prisma.emailLog.groupBy({
        by: ["campaignId", "status"],
        where: { campaignId: { in: ids } },
        _count: { _all: true },
      })
    : [];

  const delivery = new Map<string, { sent: number; total: number }>();
  for (const row of grouped ?? []) {
    const entry = delivery.get(row.campaignId) ?? { sent: 0, total: 0 };
    entry.total += row._count._all;
    if (SENT_STATUSES.includes(row.status)) entry.sent += row._count._all;
    delivery.set(row.campaignId, entry);
  }

  return NextResponse.json({
    data: campaigns.map((c) => ({ ...c, delivery: delivery.get(c.id) ?? { sent: 0, total: 0 } })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    }
  });
});

export const POST = apiHandler(async (req: Request) => {
  const { userId } = await auth();

  if (!userId) {
    throw new UnauthorizedError();
  }

  const rateLimit = rateLimiter.check(userId, 20, 60000); // 20 requests/minute per user as per spec
  if (!rateLimit.success) {
    throw new RateLimitError();
  }

  const { workspace } = await getOrCreateWorkspace(userId);

  const body = await req.json();
  const validation = CampaignSchema.safeParse(body);

  if (!validation.success) {
    throw new ValidationError("Validation failed", "VALIDATION_ERROR");
  }

  const { name, goal, targetAudience } = validation.data;

  const campaign = await prisma.campaign.create({
    data: {
      name,
      goal,
      targetAudience,
      workspaceId: workspace.id,
    },
  });

  return NextResponse.json(campaign);
});

export const PATCH = apiHandler(async (req: Request) => {
  const { userId } = await auth();

  if (!userId) {
    throw new UnauthorizedError();
  }

  const { workspace } = await getOrCreateWorkspace(userId);

  const body = await req.json();
  const validation = UpdateCampaignSchema.safeParse(body);

  if (!validation.success) {
    throw new ValidationError("Validation failed");
  }

  const { id, ...updateData } = validation.data;

  const existingCampaign = await prisma.campaign.findUnique({
    where: { id },
  });

  if (!existingCampaign || existingCampaign.workspaceId !== workspace.id || existingCampaign.deletedAt) {
    throw new NotFoundError("Campaign not found");
  }

  const campaign = await prisma.campaign.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json(campaign);
});

export const DELETE = apiHandler(async (req: Request) => {
  const { userId } = await auth();

  if (!userId) {
    throw new UnauthorizedError();
  }

  const { workspace } = await getOrCreateWorkspace(userId);

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    throw new ValidationError("Campaign ID is required");
  }

  const existingCampaign = await prisma.campaign.findUnique({
    where: { id },
  });

  if (!existingCampaign || existingCampaign.workspaceId !== workspace.id || existingCampaign.deletedAt) {
    throw new NotFoundError("Campaign not found");
  }

  await prisma.campaign.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  return NextResponse.json({ success: true, message: "Campaign deleted" });
});
