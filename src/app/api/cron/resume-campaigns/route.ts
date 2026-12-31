import { timingSafeEqual } from "crypto";
import { start } from "workflow/api";
import prisma from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { getQuota } from "@/lib/mail/quota";
import { refreshStatuses } from "@/lib/mail/status";
import { sendCampaign } from "@/workflows/send-campaign";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Runs once a day: resumes campaigns that hit the daily limit, then checks delivery reports. */
export async function GET(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });

  const campaigns = await prisma.campaign.findMany({
    where: { status: "PARTIAL", deletedAt: null },
    include: { workspace: { select: { userId: true } } },
    orderBy: { updatedAt: "asc" },
  });

  let resumed = 0;
  for (const campaign of campaigns) {
    try {
      const { remaining } = await getQuota(campaign.workspace.userId);
      if (remaining === 0) continue;

      const waiting = await prisma.emailLog.findMany({
        where: { campaignId: campaign.id, status: "QUOTA_EXCEEDED" },
        select: { id: true },
        orderBy: { createdAt: "asc" },
        take: remaining,
      });
      const ids = waiting.map((l) => l.id);
      await prisma.emailLog.updateMany({ where: { id: { in: ids } }, data: { status: "PENDING", sentAt: null } });
      try {
        await start(sendCampaign, [campaign.id]);
      } catch (err) {
        await prisma.emailLog.updateMany({ where: { id: { in: ids } }, data: { status: "QUOTA_EXCEEDED" } });
        throw err;
      }
      resumed++;
    } catch (err) {
      logger.error(`[CRON] Could not resume campaign ${campaign.id}`, err);
    }
  }

  const updated = await refreshStatuses({ limit: 300 });
  logger.info("[CRON] Done", { resumed, updated });
  return Response.json({ success: true, resumed, updated });
}
