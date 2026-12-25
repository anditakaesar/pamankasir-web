import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import {
  toVariantGroupAdminDto,
  VARIANT_GROUP_ADMIN_INCLUDE,
} from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import {
  normalizeSelectionBounds,
  upsertVariantGroupSchema,
} from "@/lib/menu/schemas";

class VariantRouteError extends Error {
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
  const guard = await requireApiPermission("menu:manage");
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
      { error: "Format data varian tidak valid." },
      { status: 400 },
    );
  }

  const parsed = upsertVariantGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data varian tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const bounds = normalizeSelectionBounds(input);

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.variantGroup.findFirst({
        where: { id, storeId: session.storeId },
        select: {
          id: true,
          options: {
            select: { id: true },
          },
        },
      });

      if (!existing) {
        throw new VariantRouteError(404, "Grup varian tidak ditemukan.");
      }

      const existingOptionIds = new Set(existing.options.map((opt) => opt.id));
      const incomingExistingIds = new Set<string>();

      for (const opt of input.options) {
        if (opt.id) {
          if (!existingOptionIds.has(opt.id)) {
            throw new VariantRouteError(
              400,
              "Sebagian opsi varian tidak valid untuk grup ini.",
            );
          }
          if (incomingExistingIds.has(opt.id)) {
            throw new VariantRouteError(
              400,
              "Opsi varian mengandung ID duplikat.",
            );
          }
          incomingExistingIds.add(opt.id);
        }
      }

      const toDeleteIds = existing.options
        .map((opt) => opt.id)
        .filter((optId) => !incomingExistingIds.has(optId));

      await tx.variantGroup.update({
        where: { id },
        data: {
          name: input.name,
          selectionRule: input.selectionRule,
          minSelect: bounds.minSelect,
          maxSelect: bounds.maxSelect,
        },
      });

      if (toDeleteIds.length > 0) {
        await tx.variantOption.deleteMany({
          where: {
            variantGroupId: id,
            id: { in: toDeleteIds },
          },
        });
      }

      for (const [index, opt] of input.options.entries()) {
        if (opt.id) {
          await tx.variantOption.update({
            where: { id: opt.id },
            data: {
              name: opt.name,
              priceDeltaIdr: opt.priceDeltaIdr,
              sortOrder: index + 1,
            },
          });
        } else {
          await tx.variantOption.create({
            data: {
              variantGroupId: id,
              name: opt.name,
              priceDeltaIdr: opt.priceDeltaIdr,
              sortOrder: index + 1,
            },
          });
        }
      }

      return tx.variantGroup.findUniqueOrThrow({
        where: { id },
        include: VARIANT_GROUP_ADMIN_INCLUDE,
      });
    });

    revalidateCatalogPaths();

    return NextResponse.json(toVariantGroupAdminDto(updated), { status: 200 });
  } catch (error) {
    if (error instanceof VariantRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Grup varian tidak ditemukan.",
    });
    if (mapped) return mapped;
    throw error;
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission("menu:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { id } = await context.params;

  try {
    const deletedId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.variantGroup.findFirst({
        where: { id, storeId: session.storeId },
        select: {
          id: true,
          _count: {
            select: { menuItems: true },
          },
        },
      });

      if (!existing) {
        throw new VariantRouteError(404, "Grup varian tidak ditemukan.");
      }

      if (existing._count.menuItems > 0) {
        throw new VariantRouteError(
          409,
          `Grup varian masih digunakan oleh ${existing._count.menuItems} menu. Lepaskan tautan menu terlebih dahulu.`,
        );
      }

      await tx.variantGroup.delete({ where: { id: existing.id } });
      return existing.id;
    });

    revalidateCatalogPaths();

    return NextResponse.json({ deletedId }, { status: 200 });
  } catch (error) {
    if (error instanceof VariantRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Grup varian tidak ditemukan.",
      conflict: "Grup varian masih digunakan oleh menu.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
