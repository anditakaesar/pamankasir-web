import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { toOrderDetailDto } from "@/lib/pos/order-queries";
import { voidOrderSchema } from "@/lib/pos/order-schemas";
import { hasPermission } from "@/lib/rbac/service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission(["pos:access", "orders:void"]);
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;
  const { id } = await context.params;

  let body: unknown = {};
  try {
    const rawText = await request.text();
    if (rawText.trim()) {
      body = JSON.parse(rawText);
    }
  } catch {
    return NextResponse.json(
      { error: "Format data pembatalan tidak valid." },
      { status: 400 },
    );
  }

  const parsed = voidOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Alasan pembatalan tidak valid.",
      },
      { status: 400 },
    );
  }

  const existing = await prisma.order.findFirst({
    where: { id, storeId: session.storeId },
    select: { id: true, status: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 },
    );
  }

  if (existing.status === "VOID") {
    return NextResponse.json(
      { error: "Pesanan ini sudah dibatalkan." },
      { status: 409 },
    );
  }

  if (existing.status === "OPEN") {
    if (!hasPermission(session.permissions, "pos:access")) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk membatalkan tagihan terbuka." },
        { status: 403 },
      );
    }
  } else if (existing.status === "PAID") {
    if (!hasPermission(session.permissions, "orders:void")) {
      return NextResponse.json(
        {
          error:
            "Anda tidak memiliki izin (orders:void) untuk membatalkan pesanan yang sudah lunas.",
        },
        { status: 403 },
      );
    }
    if (parsed.data.reason.trim().length < 3) {
      return NextResponse.json(
        {
          error:
            "Alasan pembatalan wajib diisi minimal 3 karakter untuk pesanan lunas.",
        },
        { status: 400 },
      );
    }
  }

  const voided = await prisma.order.update({
    where: { id },
    data: {
      status: "VOID",
      voidReason: parsed.data.reason.trim() || null,
      voidedAt: new Date(),
      voidedById: session.userId,
    },
    include: {
      items: { orderBy: { id: "asc" } },
      charges: { orderBy: { id: "asc" } },
    },
  });

  return NextResponse.json(toOrderDetailDto(voided), { status: 200 });
}
