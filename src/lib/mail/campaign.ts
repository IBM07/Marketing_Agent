import type { EmailLog } from "@prisma/client";
import prisma from "../prisma";
import { resolveMail } from "./config";
import { toEmailHtml } from "./content";
import { BATCH_SIZE, sendBatch } from "./dispatcher";
import { withUnsubscribeLink } from "./unsubscribe";

/**
 * Sends the next batch of a campaign's queued emails. Returns how many it handled; 0 means done.
 *
 * `sentAt` is set when an email is claimed, before it is sent. If the server dies in between,
 * the email is reported as failed instead of being sent a second time.
 */
export async function sendNextBatch(campaignId: string): Promise<number> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { workspace: { include: { user: true } } },
  });
  if (!campaign || campaign.deletedAt) return 0;

  const mail = resolveMail(campaign.workspace.user);
  if (!mail.ok) {
    await prisma.emailLog.updateMany({
      where: { campaignId, status: "PENDING" },
      data: { status: "FAILED", error: mail.message, sentAt: null },
    });
    return 0;
  }
  const { config } = mail;

  const claimed = await prisma.$queryRaw<EmailLog[]>`
    UPDATE "EmailLog" SET "sentAt" = NOW() AT TIME ZONE 'UTC', "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE id IN (
      SELECT id FROM "EmailLog"
      WHERE "campaignId" = ${campaignId} AND status = 'PENDING' AND "sentAt" IS NULL
      ORDER BY "createdAt", id LIMIT ${BATCH_SIZE[config.provider]} FOR UPDATE SKIP LOCKED
    )
    RETURNING *`;
  if (claimed.length === 0) return 0;

  // Someone may have opted out while the campaign was waiting.
  const optedOut = await prisma.unsubscribe.findMany({
    where: { workspaceId: campaign.workspaceId, email: { in: claimed.map((l) => l.recipient.toLowerCase()) } },
    select: { email: true },
  });
  const blocked = new Set(optedOut.map((u) => u.email));
  const toSend = claimed.filter((l) => !blocked.has(l.recipient.toLowerCase()));
  const skipped = claimed.filter((l) => blocked.has(l.recipient.toLowerCase()));
  if (skipped.length > 0) {
    await prisma.emailLog.updateMany({
      where: { id: { in: skipped.map((l) => l.id) } },
      data: { status: "FAILED", error: "Unsubscribed", sentAt: null },
    });
  }

  const results = await sendBatch(
    config,
    toSend.map((l) => ({
      recipient: l.recipient,
      subject: l.subject,
      html: withUnsubscribeLink(toEmailHtml(l.content), l.recipient, campaign.workspaceId),
    }))
  );

  await prisma.$transaction(
    toSend.map((log, i) => {
      const result = results[i];
      return prisma.emailLog.update({
        where: { id: log.id },
        data: result.ok
          ? {
              status: "SENT",
              sentAt: new Date(),
              [config.provider === "resend" ? "resendId" : "smtpMessageId"]: result.messageId ?? null,
            }
          : { status: "FAILED", sentAt: null, error: result.error },
      });
    })
  );
  return claimed.length;
}

/** Closes a send: settles emails whose outcome was lost, then sets the campaign's status. */
export async function finishSend(campaignId: string): Promise<void> {
  await prisma.emailLog.updateMany({
    where: { campaignId, status: "PENDING" },
    data: { status: "FAILED", sentAt: null, error: "Sending was interrupted, so this email may not have arrived." },
  });

  const [waiting, sent, tracked] = await Promise.all([
    prisma.emailLog.count({ where: { campaignId, status: "QUOTA_EXCEEDED" } }),
    prisma.emailLog.count({ where: { campaignId, status: { notIn: ["FAILED", "QUOTA_EXCEEDED"] } } }),
    prisma.emailLog.count({ where: { campaignId, resendId: { not: null } } }),
  ]);
  // Resend campaigns stay active until delivery is confirmed. SMTP gives no such report.
  const status = waiting > 0 ? "PARTIAL" : sent === 0 ? "DRAFT" : tracked > 0 ? "ACTIVE" : "COMPLETED";
  await prisma.campaign.update({ where: { id: campaignId }, data: { status } });
}
