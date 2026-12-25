import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { CHARGE_ADMIN_INCLUDE, toChargeAdminDto } from "@/lib/settings/queries";
import {
  normalizeChargeRules,
  patchChargeSchema,
  upsertChargeSchema,
} from "@/lib/settings/schemas";

class ChargeRouteError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission("settings:charges");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { id } = await context.params;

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

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.additionalCharge.findFirst({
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
        throw new ChargeRouteError(404, "Biaya tambahan tidak ditemukan.");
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
        throw new ChargeRouteError(
          400,
          validated.error.issues[0]?.message ??
            "Data biaya tambahan tidak valid.",
        );
      }

      return tx.additionalCharge.update({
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
    });

    revalidatePath("/kasir", "layout");
    revalidatePath("/pengaturan");
    revalidatePath("/pengaturan/biaya-tambahan");

    return NextResponse.json(toChargeAdminDto(updated), { status: 200 });
  } catch (error) {
    if (error instanceof ChargeRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Biaya tambahan tidak ditemukan.",
    });
    if (mapped) return mapped;
    throw error;
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission("settings:charges");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { id } = await context.params;

  try {
    const deletedId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.additionalCharge.findFirst({
        where: { id, storeId: session.storeId },
        select: {
          id: true,
          _count: {
            select: { orderCharges: true },
          },
        },
      });

      if (!existing) {
        throw new ChargeRouteError(404, "Biaya tambahan tidak ditemukan.");
      }

      if (existing._count.orderCharges > 0) {
        throw new ChargeRouteError(
          409,
          `Biaya tambahan masih tercatat pada ${existing._count.orderCharges} transaksi. Nonaktifkan saja agar tidak muncul di Kasir.`,
        );
      }

      await tx.additionalCharge.delete({
        where: { id: existing.id },
      });
      return existing.id;
    });

    revalidatePath("/kasir", "layout");
    revalidatePath("/pengaturan");
    revalidatePath("/pengaturan/biaya-tambahan");

    return NextResponse.json({ deletedId }, { status: 200 });
  } catch (error) {
    if (error instanceof ChargeRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Biaya tambahan tidak ditemukan.",
      conflict: "Biaya tambahan masih tercatat pada transaksi.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
