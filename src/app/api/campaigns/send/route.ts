import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { start } from "workflow/api";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { rateLimiter } from "@/lib/rate-limit";
import { apiHandler } from "@/lib/api-handler";
import { AppError, NotFoundError, QuotaError, RateLimitError, UnauthorizedError, ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { resolveMail } from "@/lib/mail/config";
import { sanitizeEmail } from "@/lib/mail/content";
import { getQuota } from "@/lib/mail/quota";
import { getOrCreateWorkspace } from "@/lib/workspace";
import { sendCampaign } from "@/workflows/send-campaign";

const SendEmailSchema = z.object({
  campaignId: z.string().uuid(),
  recipients: z
    .array(z.string().trim().toLowerCase().email())
    .min(1, "At least one valid recipient is required")
    .max(500, "Max 500 recipients per request"),
  subject: z.string().trim().min(1, "Subject is required").max(300),
  content: z.string().min(1, "Content is required").max(100_000),
});

/**
 * POST /api/campaigns/send
 *
 * Queues one email per recipient and returns at once. A workflow does the sending, so a long
 * list neither times out nor needs the browser to stay open.
 */
export const POST = apiHandler(async (req: Request) => {
  const { userId } = await auth();
  if (!userId) throw new UnauthorizedError();
  if (!rateLimiter.check(`send:${userId}`, 5, 60000).success) throw new RateLimitError();

  const validation = SendEmailSchema.safeParse(await req.json().catch(() => null));
  if (!validation.success) throw new ValidationError(validation.error.issues[0]?.message ?? "Validation failed");
  const { campaignId, subject } = validation.data;
  const recipients = Array.from(new Set(validation.data.recipients));
  const content = sanitizeEmail(validation.data.content);

  const { user } = await getOrCreateWorkspace(userId);
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, include: { workspace: true } });
  if (!campaign || campaign.workspace.userId !== user.id || campaign.deletedAt) {
    throw new NotFoundError("Campaign not found or unauthorized");
  }

  const mail = resolveMail(user);
  if (!mail.ok) throw new AppError(400, mail.message, "MAIL_NOT_CONFIGURED");

  const [optedOut, already] = await Promise.all([
    prisma.unsubscribe.findMany({
      where: { workspaceId: campaign.workspaceId, email: { in: recipients } },
      select: { email: true },
    }),
    // A double click must not email anyone twice.
    prisma.emailLog.findMany({ where: { campaignId, recipient: { in: recipients } }, select: { recipient: true } }),
  ]);
  const exclude = new Set([...optedOut.map((u) => u.email), ...already.map((l) => l.recipient)]);
  const targets = recipients.filter((r) => !exclude.has(r));
  if (targets.length === 0) {
    return NextResponse.json({ success: true, queued: 0, skipped: 0, unsubscribed: optedOut.length, isPartial: false });
  }

  const quota = await getQuota(user.id);
  if (quota.remaining === 0) {
    throw new QuotaError("Daily limit reached. Try again after midnight UTC.", quota.used, quota.limit);
  }
  const queued = Math.min(targets.length, quota.remaining);

  const leads = await prisma.lead.findMany({
    where: { workspaceId: campaign.workspaceId, email: { in: targets } },
    select: { id: true, email: true },
  });
  const leadByEmail = new Map(leads.map((l) => [l.email, l.id]));

  await prisma.$transaction([
    prisma.emailLog.createMany({
      data: targets.map((recipient, i) => ({
        campaignId,
        leadId: leadByEmail.get(recipient) ?? null,
        recipient,
        subject,
        content,
        status: i < queued ? ("PENDING" as const) : ("QUOTA_EXCEEDED" as const),
      })),
    }),
    prisma.campaignLead.createMany({
      skipDuplicates: true,
      data: leads.map((lead) => ({ campaignId, leadId: lead.id })),
    }),
    prisma.campaign.update({ where: { id: campaignId }, data: { status: "ACTIVE" } }),
  ]);

  try {
    await start(sendCampaign, [campaignId]);
  } catch (err) {
    logger.error("[SEND] Could not start sending", err);
    // Nothing was sent, so clear the queue and let the user try again.
    await prisma.$transaction([
      prisma.emailLog.deleteMany({ where: { campaignId, recipient: { in: targets }, sentAt: null } }),
      prisma.campaign.update({ where: { id: campaignId }, data: { status: "DRAFT" } }),
    ]);
    throw new AppError(503, "Sending could not be started. Please try again in a few minutes.", "START_FAILED");
  }

  return NextResponse.json({
    success: true,
    queued,
    skipped: targets.length - queued,
    unsubscribed: optedOut.length,
    isPartial: targets.length > queued,
  });
});
