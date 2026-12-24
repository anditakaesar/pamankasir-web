import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { CHARGE_ADMIN_INCLUDE, toChargeAdminDto } from "@/lib/settings/queries";
import {
  normalizeChargeRules,
  patchChargeSchema,
  upsertChargeSchema,
} from "@/lib/settings/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const existing = await prisma.additionalCharge.findFirst({
    where: { id, storeId: session.storeId },
    select: {
      id: true,
      name: true,
      pricingType: true,
      value: true,
      autoApply: true,
      isActive: true,
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Biaya tambahan tidak ditemukan." },
      { status: 404 },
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

  const partial = patchChargeSchema.safeParse(body);
  if (!partial.success) {
    return NextResponse.json(
      {
        error:
          partial.error.issues[0]?.message ??
          "Data biaya tambahan tidak valid.",
        issues: partial.error.flatten(),
      },
      { status: 400 },
    );
  }

  const merged = {
    name: partial.data.name ?? existing.name,
    pricingType: partial.data.pricingType ?? existing.pricingType,
    value: partial.data.value ?? existing.value,
    autoApply: partial.data.autoApply ?? existing.autoApply,
    isActive: partial.data.isActive ?? existing.isActive,
  };

  const normalized = normalizeChargeRules(merged);
  const validated = upsertChargeSchema.safeParse({
    ...merged,
    value: normalized.value,
    autoApply: normalized.autoApply,
  });

  if (!validated.success) {
    return NextResponse.json(
      {
        error:
          validated.error.issues[0]?.message ??
          "Data biaya tambahan tidak valid.",
        issues: validated.error.flatten(),
      },
      { status: 400 },
    );
  }

  const updated = await prisma.additionalCharge.update({
    where: { id: existing.id },
    data: {
      name: validated.data.name,
      pricingType: validated.data.pricingType,
      value: normalized.value,
      autoApply: normalized.autoApply,
      isActive: validated.data.isActive,
    },
    include: CHARGE_ADMIN_INCLUDE,
  });

  revalidatePath("/kasir");
  revalidatePath("/pengaturan/biaya-tambahan");

  return NextResponse.json(toChargeAdminDto(updated), { status: 200 });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const existing = await prisma.additionalCharge.findFirst({
    where: { id, storeId: session.storeId },
    select: {
      id: true,
      _count: {
        select: { orderCharges: true },
      },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Biaya tambahan tidak ditemukan." },
      { status: 404 },
    );
  }

  if (existing._count.orderCharges > 0) {
    return NextResponse.json(
      {
        error: `Biaya tambahan masih tercatat pada ${existing._count.orderCharges} transaksi. Nonaktifkan saja agar tidak muncul di Kasir.`,
      },
      { status: 409 },
    );
  }

  await prisma.additionalCharge.delete({
    where: { id: existing.id },
  });

  revalidatePath("/kasir");
  revalidatePath("/pengaturan/biaya-tambahan");

  return NextResponse.json({ deletedId: existing.id }, { status: 200 });
}
