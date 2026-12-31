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

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: { workspaces: true },
  });

  if (!user || user.workspaces.length === 0) {
    return NextResponse.json({ chartData: [], summary: {} });
  }

  const workspaceId = user.workspaces[0].id;

  // Get all email logs for this workspace
  const emailLogs = await prisma.emailLog.findMany({
    where: {
      campaign: {
        workspaceId,
        deletedAt: null,
      }
    },
    orderBy: { createdAt: 'asc' },
  });

  // Aggregate by date
  const aggregated: Record<string, { sent: number, opened: number, clicked: number, failed: number }> = {};
  
  emailLogs.forEach(log => {
    // using ISO string up to 'YYYY-MM-DD'
    const dateStr = log.createdAt.toISOString().split('T')[0];
    if (!aggregated[dateStr]) {
      aggregated[dateStr] = { sent: 0, opened: 0, clicked: 0, failed: 0 };
    }
    
    if (["SENT", "DELIVERED", "OPENED", "CLICKED"].includes(log.status)) {
      aggregated[dateStr].sent += 1;
    }
    if (["OPENED", "CLICKED"].includes(log.status)) {
      aggregated[dateStr].opened += 1;
    }
    if (log.status === "CLICKED") {
      aggregated[dateStr].clicked += 1;
    }
    if (["FAILED", "BOUNCED", "COMPLAINED"].includes(log.status)) {
      aggregated[dateStr].failed += 1;
    }
  });

  const chartData = Object.keys(aggregated).sort().map(date => ({
    date,
    ...aggregated[date]
  }));

  const totalSent = chartData.reduce((acc, curr) => acc + curr.sent, 0);
  const totalOpened = chartData.reduce((acc, curr) => acc + curr.opened, 0);
  const totalClicked = chartData.reduce((acc, curr) => acc + curr.clicked, 0);

  // Only Resend reports opens and clicks, so SMTP sends have no rate rather than a rate of 0%.
  const tracked = emailLogs.filter(log => log.resendId && SENT_STATUSES.includes(log.status)).length;
  const rate = (count: number) => (tracked > 0 ? `${((count / tracked) * 100).toFixed(1)}%` : "–");
  const summary = { totalSent, openRate: rate(totalOpened), clickRate: rate(totalClicked) };

  return NextResponse.json({ chartData, summary });
});
