import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const HEALTH_CACHE_TTL_MS = 5_000;

let cachedHealth: { ok: boolean; expiresAt: number } | null = null;

export async function GET() {
  const now = Date.now();
  if (cachedHealth && now < cachedHealth.expiresAt) {
    return cachedHealth.ok
      ? NextResponse.json({ status: "ok" }, { status: 200 })
      : NextResponse.json(
          { status: "error", message: "Database unavailable" },
          { status: 503 },
        );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    cachedHealth = { ok: true, expiresAt: now + HEALTH_CACHE_TTL_MS };
    return NextResponse.json({ status: "ok" }, { status: 200 });
  } catch {
    cachedHealth = { ok: false, expiresAt: now + HEALTH_CACHE_TTL_MS };
    return NextResponse.json(
      { status: "error", message: "Database unavailable" },
      { status: 503 },
    );
  }
}
