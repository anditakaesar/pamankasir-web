import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export interface PrismaErrorMessages {
  notFound?: string;
  conflict?: string;
}

/**
 * Maps known Prisma constraint/not-found errors to HTTP 404/409 JSON responses.
 * Returns null for any unrelated error so unexpected failures still propagate.
 */
export function mapPrismaError(
  error: unknown,
  messages: PrismaErrorMessages = {},
): NextResponse | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }

  if (error.code === "P2025") {
    return NextResponse.json(
      { error: messages.notFound ?? "Data tidak ditemukan." },
      { status: 404 },
    );
  }

  if (error.code === "P2002" || error.code === "P2003") {
    return NextResponse.json(
      {
        error:
          messages.conflict ??
          "Data sedang digunakan atau terjadi konflik perubahan. Muat ulang halaman dan coba lagi.",
      },
      { status: 409 },
    );
  }

  return null;
}
