import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import prisma from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { UnauthorizedError } from "@/lib/errors";
import { SENT_STATUSES } from "@/lib/email-status";

export const GET = apiHandler(async (_req: Request) => {
  const { userId } = await auth();

  if (!userId) {
    throw new UnauthorizedError();
  }

  // Get user's workspace
  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: { workspaces: true },
  });

  if (!user || user.workspaces.length === 0) {
    return NextResponse.json({
      activeCampaigns: 0,
      totalSent: 0,
      totalDelivered: 0,
      deliveryRate: "–"
    });
  }

  const workspaceId = user.workspaces[0].id;

  // 1. Get Active Campaigns count
  const activeCampaigns = await prisma.campaign.count({
    where: {
      workspaceId,
      status: { in: ["ACTIVE", "PARTIAL"] },
      deletedAt: null,
    }
  });

  // 2. Get Email Stats across all campaigns in this workspace
  const emailLogs = await prisma.emailLog.findMany({
    where: {
      campaign: {
        workspaceId,
      }
    },
    select: {
      status: true,
      resendId: true,
    }
  });

  const totalSent = emailLogs.filter(log => SENT_STATUSES.includes(log.status)).length;
  const totalDelivered = emailLogs.filter(log => ["DELIVERED", "OPENED", "CLICKED"].includes(log.status)).length;
  
  // Only Resend reports deliveries. With SMTP there is nothing to report, which is not the same as 0%.
  const tracked = emailLogs.filter(log => log.resendId && SENT_STATUSES.includes(log.status)).length;
  const deliveryRate = tracked > 0 ? `${((totalDelivered / tracked) * 100).toFixed(1)}%` : "–";

  return NextResponse.json({
    activeCampaigns,
    totalSent,
    totalDelivered: totalSent > 0 && tracked === 0 ? null : totalDelivered,
    deliveryRate
  });
});
