import nodemailer from "nodemailer";
import { Resend } from "resend";
import type { MailConfig } from "./config";

export interface MailItem {
  recipient: string;
  subject: string;
  html: string;
}

export type MailResult = { ok: true; messageId?: string } | { ok: false; error: string };

/** How many emails one call may carry: Resend's batch limit, or a gentle pace for a mail server. */
export const BATCH_SIZE = { resend: 100, smtp: 20 } as const;
const SMTP_CONNECTIONS = 5;

function reason(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 300);
}

/** Sends one batch and returns a result for each item, in order. Never throws and never resends. */
export async function sendBatch(config: MailConfig, items: MailItem[]): Promise<MailResult[]> {
  if (items.length === 0) return [];

  if (config.provider === "resend") {
    try {
      const { data, error } = await new Resend(config.apiKey).batch.send(
        items.map((item) => ({ from: config.from, to: [item.recipient], subject: item.subject, html: item.html }))
      );
      if (error) return items.map(() => ({ ok: false, error: error.message }));
      return items.map((_, i) => ({ ok: true, messageId: data?.data?.[i]?.id }));
    } catch (err) {
      return items.map(() => ({ ok: false, error: reason(err) }));
    }
  }

  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.password },
    pool: true,
    maxConnections: SMTP_CONNECTIONS,
    connectionTimeout: 8000,
    greetingTimeout: 5000,
    socketTimeout: 20_000,
  });
  try {
    return await Promise.all(
      items.map((item) =>
        transport.sendMail({ from: config.from, to: item.recipient, subject: item.subject, html: item.html }).then(
          (info): MailResult => ({ ok: true, messageId: info.messageId }),
          (err): MailResult => ({ ok: false, error: reason(err) })
        )
      )
    );
  } finally {
    transport.close();
  }
}
