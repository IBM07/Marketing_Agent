import type { User } from "@prisma/client";
import { logger } from "../logger";
import { decrypt } from "../security";

/** Ready to send with: the secrets are decrypted, so keep this out of workflow inputs, outputs and logs. */
export type MailConfig =
  | { provider: "resend"; apiKey: string; from: string }
  | { provider: "smtp"; host: string; port: number; user: string; password: string; from: string };

export type MailUser = Pick<
  User,
  "resendApiKey" | "smtpHost" | "smtpPort" | "smtpUser" | "smtpPassword" | "senderEmail" | "senderName"
>;

export type ResolvedMail = { ok: true; config: MailConfig } | { ok: false; message: string };

function sender(email: string, name: string | null): string {
  return name ? `"${name.replace(/["\\\r\n]/g, "")}" <${email}>` : email;
}

/** The user's Resend key, else their SMTP server, else the server's own Resend key when self-hosting. */
export function resolveMail(user: MailUser): ResolvedMail {
  try {
    if (user.resendApiKey) {
      if (!user.senderEmail) return { ok: false, message: "Add a sender email in Settings. It must use a domain you verified in Resend." };
      return { ok: true, config: { provider: "resend", apiKey: decrypt(user.resendApiKey), from: sender(user.senderEmail, user.senderName) } };
    }
    if (user.smtpHost && user.smtpPort && user.smtpUser && user.smtpPassword) {
      const from = user.senderEmail || user.smtpUser;
      if (!from.includes("@")) return { ok: false, message: "Add a sender email in Settings." };
      return {
        ok: true,
        config: {
          provider: "smtp",
          host: user.smtpHost,
          port: user.smtpPort,
          user: user.smtpUser,
          password: decrypt(user.smtpPassword),
          from: sender(from, user.senderName),
        },
      };
    }
  } catch (err) {
    logger.error("[MAIL] Could not decrypt mail credentials", err);
    return { ok: false, message: "Your saved email credentials could not be read. Please save them again in Settings." };
  }

  if (process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL) {
    return { ok: true, config: { provider: "resend", apiKey: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM_EMAIL } };
  }
  return { ok: false, message: "Add your SMTP details or a Resend key in Settings before sending." };
}
