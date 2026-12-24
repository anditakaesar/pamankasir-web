import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { CHARGE_ADMIN_INCLUDE, toChargeAdminDto } from "@/lib/settings/queries";
import {
  normalizeChargeRules,
  upsertChargeSchema,
} from "@/lib/settings/schemas";

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const rows = await prisma.additionalCharge.findMany({
    where: { storeId: session.storeId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: CHARGE_ADMIN_INCLUDE,
  });

  return NextResponse.json(rows.map(toChargeAdminDto), { status: 200 });
}

export async function POST(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data biaya tambahan tidak valid." },
      { status: 400 },
    );
  }

  const parsed = upsertChargeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data biaya tambahan tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const normalized = normalizeChargeRules({
    pricingType: input.pricingType,
    value: input.value,
    autoApply: input.autoApply,
  });

  const created = await prisma.$transaction(async (tx) => {
    const agg = await tx.additionalCharge.aggregate({
      where: { storeId: session.storeId },
      _max: { sortOrder: true },
    });

    return tx.additionalCharge.create({
      data: {
        storeId: session.storeId,
        name: input.name,
        pricingType: input.pricingType,
        value: normalized.value,
        autoApply: normalized.autoApply,
        isActive: input.isActive,
        sortOrder: (agg._max.sortOrder ?? 0) + 1,
      },
      include: CHARGE_ADMIN_INCLUDE,
    });
  });

  revalidatePath("/kasir");
  revalidatePath("/pengaturan/biaya-tambahan");

  return NextResponse.json(toChargeAdminDto(created), { status: 201 });
}
