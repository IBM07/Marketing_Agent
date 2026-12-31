import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** GET /api/health: public, so it says only whether the app can do its job. */
export async function GET() {
  let db: "connected" | "error" = "connected";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    logger.error("[HEALTH] Database check failed", err);
    db = "error";
  }
  const encryption = process.env.ENCRYPTION_KEY ? "configured" : "missing";
  const ok = db === "connected" && encryption === "configured";
  return NextResponse.json({ status: ok ? "ok" : "error", db, encryption }, { status: ok ? 200 : 503 });
}
