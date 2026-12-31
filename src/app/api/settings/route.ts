import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { UnauthorizedError, ValidationError } from "@/lib/errors";
import { encrypt } from "@/lib/security";
import { KEY_FIELDS, resolveKeys } from "@/lib/keys";
import { resolveMail } from "@/lib/mail/config";
import { getQuota } from "@/lib/mail/quota";
import { getOrCreateWorkspace } from "@/lib/workspace";

const MASK = "••••••••";

/** Every encrypted column a user can set. The browser only ever sees MASK. */
const SECRET_FIELDS = ["smtpPassword", "resendApiKey", ...KEY_FIELDS] as const;
const secret = z.string().trim().max(500).optional();

const SettingsSchema = z.object({
  smtpHost: z.string().trim().max(255).optional().nullable(),
  smtpPort: z
    .number()
    .refine((port) => [25, 465, 587, 2525].includes(port), "SMTP port must be 25, 465, 587 or 2525")
    .optional()
    .nullable(),
  smtpUser: z.string().optional().nullable(),
  smtpPassword: secret,
  resendApiKey: secret,
  serperApiKey: secret,
  cerebrasApiKey: secret,
  groqApiKey: secret,
  geminiApiKey: secret,
  senderEmail: z.string().email().optional().nullable(),
  senderName: z.string().optional().nullable(),
});


// ── GET — Load settings (masked secrets) ──────────────────────────────────
export const GET = apiHandler(async () => {
  const { userId } = await auth();
  if (!userId) throw new UnauthorizedError();

  const { user } = await getOrCreateWorkspace(userId);

  const keys = resolveKeys(user);
  const secrets = Object.fromEntries(SECRET_FIELDS.map((field) => [field, user[field] ? MASK : null]));

  return NextResponse.json({
    smtpHost: user.smtpHost,
    smtpPort: user.smtpPort,
    smtpUser: user.smtpUser,
    senderEmail: user.senderEmail,
    senderName: user.senderName,
    ...secrets,
    // Which keys are usable, whether they are the user's own or set on a self-hosted server.
    ready: {
      serper: !!keys.serper,
      cerebras: keys.cerebras.length > 0,
      groq: keys.groq.length > 0,
      gemini: keys.gemini.length > 0,
      email: resolveMail(user).ok,
    },
    quota: await getQuota(user.id),
  });
});

// ── POST — Save settings with smart masking logic ─────────────────────────
export const POST = apiHandler(async (req: Request) => {
  const { userId } = await auth();
  if (!userId) throw new UnauthorizedError();

  const { user } = await getOrCreateWorkspace(userId);

  const body = await req.json();
  const validation = SettingsSchema.safeParse(body);
  if (!validation.success) {
    throw new ValidationError(validation.error.issues[0]?.message ?? "Invalid settings data");
  }

  const data = validation.data;

  // ── Component 5: Resend sandbox sender validation ─────────────────────
  // Catch invalid sender addresses at save time instead of at send time.
  if (data.senderEmail && data.senderEmail.toLowerCase().includes("resend.dev")) {
    throw new ValidationError(
      "Cannot use a Resend sandbox address (e.g. onboarding@resend.dev) as your sender email. " +
      "Please verify a custom domain in your Resend dashboard and use that address instead."
    );
  }

  const updatePayload: Prisma.UserUpdateInput = {};

  // Smart masking logic for encrypted fields:
  // - "••••••••" → skip (user didn't change it)
  // - "" (empty) → set to null (clear the key)
  // - new string → encrypt() it → save

  for (const field of SECRET_FIELDS) {
    const value = data[field];
    if (value !== undefined && value !== MASK) updatePayload[field] = value === "" ? null : encrypt(value);
  }

  // Plain-text fields → save directly
  if (data.smtpHost !== undefined) updatePayload.smtpHost = data.smtpHost || null;
  if (data.smtpPort !== undefined) updatePayload.smtpPort = data.smtpPort;
  if (data.smtpUser !== undefined) updatePayload.smtpUser = data.smtpUser || null;
  if (data.senderEmail !== undefined) updatePayload.senderEmail = data.senderEmail || null;
  if (data.senderName !== undefined) updatePayload.senderName = data.senderName || null;

  if (Object.keys(updatePayload).length > 0) {
    await prisma.user.update({
      where: { id: user.id },
      data: updatePayload,
    });
  }

  return NextResponse.json({ success: true, message: "Settings saved successfully." });
});
