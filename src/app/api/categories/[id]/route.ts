import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { CATEGORY_ADMIN_INCLUDE, toCategoryAdminDto } from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import {
  computeNormalizedCategoryOrder,
  updateCategorySchema,
} from "@/lib/menu/schemas";

class CategoryRouteError extends Error {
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
      { error: "Format data kategori tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const updatedCategories = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.category.findFirst({
        where: { id, storeId: session.storeId },
        select: { id: true },
      });

      if (!existing) {
        throw new CategoryRouteError(404, "Kategori tidak ditemukan.");
      }

      await tx.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.iconKey !== undefined ? { iconKey: input.iconKey } : {}),
          ...(input.colorTone !== undefined
            ? { colorTone: input.colorTone }
            : {}),
        },
      });

      if (input.sortOrder !== undefined) {
        const all = await tx.category.findMany({
          where: { storeId: session.storeId },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true },
        });

        const normalizedIds = computeNormalizedCategoryOrder(
          all.map((c) => c.id),
          id,
          input.sortOrder,
        );

        await Promise.all(
          normalizedIds.map((catId, index) =>
            tx.category.update({
              where: { id: catId },
              data: { sortOrder: index + 1 },
            }),
          ),
        );
      }

      return tx.category.findMany({
        where: { storeId: session.storeId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: CATEGORY_ADMIN_INCLUDE,
      });
    });

    revalidateCatalogPaths();

    return NextResponse.json(updatedCategories.map(toCategoryAdminDto), {
      status: 200,
    });
  } catch (error) {
    if (error instanceof CategoryRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Kategori tidak ditemukan.",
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
    const remaining = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.category.findFirst({
        where: { id, storeId: session.storeId },
        select: {
          id: true,
          _count: {
            select: { menuItems: true },
          },
        },
      });

      if (!existing) {
        throw new CategoryRouteError(404, "Kategori tidak ditemukan.");
      }

      if (existing._count.menuItems > 0) {
        throw new CategoryRouteError(
          409,
          `Kategori masih digunakan oleh ${existing._count.menuItems} menu. Pindahkan menu terlebih dahulu.`,
        );
      }

      await tx.category.delete({ where: { id: existing.id } });

      const left = await tx.category.findMany({
        where: { storeId: session.storeId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true },
      });

      await Promise.all(
        left.map((cat, index) =>
          tx.category.update({
            where: { id: cat.id },
            data: { sortOrder: index + 1 },
          }),
        ),
      );

      return tx.category.findMany({
        where: { storeId: session.storeId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: CATEGORY_ADMIN_INCLUDE,
      });
    });

    revalidateCatalogPaths();

    return NextResponse.json(
      {
        deletedId: id,
        categories: remaining.map(toCategoryAdminDto),
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof CategoryRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Kategori tidak ditemukan.",
      conflict: "Kategori masih digunakan oleh menu.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
