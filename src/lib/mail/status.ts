import type { EmailStatus } from "@prisma/client";
import { logger } from "../logger";
import prisma from "../prisma";
import { resolveMail } from "./config";

/** Resend's last event → our status. Later stages rank higher, and a status never moves back. */
const STAGES: Record<string, { status: EmailStatus; rank: number }> = {
  delivered: { status: "DELIVERED", rank: 2 },
  opened: { status: "OPENED", rank: 3 },
  clicked: { status: "CLICKED", rank: 4 },
  bounced: { status: "BOUNCED", rank: 5 },
  complained: { status: "COMPLAINED", rank: 6 },
};
const RANK: Partial<Record<EmailStatus, number>> = { SENT: 1, DELIVERED: 2, OPENED: 3 };

/** Asks Resend what happened to recent emails, for one campaign or for all of them. */
export async function refreshStatuses({ campaignId, limit }: { campaignId?: string; limit: number }): Promise<number> {
  const logs = await prisma.emailLog.findMany({
    where: {
      campaignId,
      resendId: { not: null },
      status: { in: ["SENT", "DELIVERED", "OPENED"] },
      sentAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    },
    include: { campaign: { include: { workspace: { include: { user: true } } } } },
    orderBy: { updatedAt: "asc" }, // The one checked longest ago goes first
    take: limit,
  });

  const touched = new Set<string>();
  const limited = new Set<string>();
  let updated = 0;

  for (const log of logs) {
    const { workspace } = log.campaign;
    if (limited.has(workspace.userId)) continue;
    const mail = resolveMail(workspace.user);
    if (!mail.ok || mail.config.provider !== "resend") continue;

    try {
      const res = await fetch(`https://api.resend.com/emails/${log.resendId}`, {
        headers: { Authorization: `Bearer ${mail.config.apiKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 429) {
        limited.add(workspace.userId);
        continue;
      }
      const stage = res.ok ? STAGES[(await res.json()).last_event] : undefined;
      const moved = stage && stage.rank > (RANK[log.status] ?? 0);
      // An unchanged email is written too, so that updatedAt sends it to the back of the queue.
      await prisma.emailLog.update({ where: { id: log.id }, data: { status: moved ? stage.status : log.status } });

      if (moved) {
        updated++;
        touched.add(log.campaignId);
        if (stage.status === "COMPLAINED") {
          const email = log.recipient.trim().toLowerCase();
          const reason = "Spam complaint";
          await prisma.unsubscribe.upsert({
            where: { workspaceId_email: { workspaceId: workspace.id, email } },
            update: { reason },
            create: { workspaceId: workspace.id, email, reason },
          });
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 200)); // Resend allows a few requests a second
    } catch (err) {
      logger.warn("[MAIL_STATUS] Could not check an email", { reason: String(err) });
    }
  }

  for (const id of touched) {
    const open = await prisma.emailLog.count({
      where: { campaignId: id, status: { in: ["PENDING", "SENT", "QUOTA_EXCEEDED"] } },
    });
    if (open === 0) await prisma.campaign.update({ where: { id }, data: { status: "COMPLETED" } });
  }
  return updated;
}
