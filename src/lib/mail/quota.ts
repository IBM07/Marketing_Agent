import prisma from "../prisma";
import { getDailyEmailLimit, type QuotaInfo } from "./providerLimits";

export function startOfToday(): Date {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

/** Today's use, counting emails still queued so that two campaigns cannot share the same allowance. */
export async function getQuota(userId: string): Promise<QuotaInfo> {
  const used = await prisma.emailLog.count({
    where: {
      campaign: { workspace: { userId } },
      OR: [
        { status: "PENDING" },
        { status: { notIn: ["PENDING", "FAILED", "QUOTA_EXCEEDED"] }, sentAt: { gte: startOfToday() } },
      ],
    },
  });
  const limit = getDailyEmailLimit();
  return { used, limit, remaining: Math.max(0, limit - used) };
}
