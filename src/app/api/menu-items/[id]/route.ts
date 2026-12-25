import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import {
  MENU_ITEM_ADMIN_INCLUDE,
  toMenuItemAdminDto,
} from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import {
  dedupeIds,
  isValidStoreImageUrl,
  updateMenuItemSchema,
} from "@/lib/menu/schemas";
import { getStorageProvider } from "@/lib/storage";

class MenuItemRouteError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function deleteImageIfUnreferenced(
  storeId: string,
  imageUrl: string,
): Promise<void> {
  const remainingRefs = await prisma.menuItem.count({
    where: { storeId, imageUrl },
  });
  if (remainingRefs > 0) {
    return;
  }

  const storage = getStorageProvider();
  const oldKey = storage.keyFromUrl(storeId, imageUrl);
  if (oldKey) {
    await storage.delete(oldKey);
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
      { error: "Format data menu tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateMenuItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data menu tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const hasImageUpdate = "imageUrl" in input && input.imageUrl !== undefined;
  const nextImageUrl = hasImageUpdate
    ? input.imageUrl
      ? input.imageUrl
      : null
    : undefined;

  if (nextImageUrl && !isValidStoreImageUrl(session.storeId, nextImageUrl)) {
    return NextResponse.json(
      { error: "URL foto produk tidak valid untuk toko ini." },
      { status: 400 },
    );
  }

  const uniqueVariantGroupIds =
    input.variantGroupIds !== undefined
      ? dedupeIds(input.variantGroupIds)
      : undefined;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.menuItem.findFirst({
        where: { id, storeId: session.storeId },
        select: {
          id: true,
          imageUrl: true,
          categoryId: true,
          pricingMode: true,
          weightUnit: true,
        },
      });

      if (!existing) {
        throw new MenuItemRouteError(404, "Menu tidak ditemukan.");
      }

      const effectivePricingMode = input.pricingMode ?? existing.pricingMode;
      let resolvedWeightUnit = existing.weightUnit;
      if (effectivePricingMode === "UNIT") {
        if (input.weightUnit !== undefined && input.weightUnit !== null) {
          throw new MenuItemRouteError(
            400,
            "Satuan berat tidak berlaku untuk menu per satuan.",
          );
        }
        resolvedWeightUnit = null;
      } else {
        if (input.weightUnit === null) {
          throw new MenuItemRouteError(
            400,
            "Satuan berat wajib dipilih untuk menu timbangan.",
          );
        }
        resolvedWeightUnit = input.weightUnit ?? existing.weightUnit ?? "KG";
      }

      const categoryChanged =
        input.categoryId !== undefined &&
        input.categoryId !== existing.categoryId;

      let nextSortOrder: number | undefined;

      if (input.categoryId !== undefined) {
        const category = await tx.category.findFirst({
          where: { id: input.categoryId, storeId: session.storeId },
          select: { id: true },
        });
        if (!category) {
          throw new MenuItemRouteError(404, "Kategori tidak ditemukan.");
        }

        if (categoryChanged) {
          const maxSortAgg = await tx.menuItem.aggregate({
            where: {
              storeId: session.storeId,
              categoryId: input.categoryId,
            },
            _max: { sortOrder: true },
          });
          nextSortOrder = (maxSortAgg._max.sortOrder ?? 0) + 1;
        }
      }

      if (uniqueVariantGroupIds && uniqueVariantGroupIds.length > 0) {
        const count = await tx.variantGroup.count({
          where: {
            storeId: session.storeId,
            id: { in: uniqueVariantGroupIds },
          },
        });
        if (count !== uniqueVariantGroupIds.length) {
          throw new MenuItemRouteError(
            400,
            "Sebagian grup varian tidak ditemukan.",
          );
        }
      }

      if (uniqueVariantGroupIds !== undefined) {
        await tx.menuItemVariantGroup.deleteMany({
          where: { menuItemId: id },
        });
        if (uniqueVariantGroupIds.length > 0) {
          await tx.menuItemVariantGroup.createMany({
            data: uniqueVariantGroupIds.map((vgId, index) => ({
              menuItemId: id,
              variantGroupId: vgId,
              sortOrder: index + 1,
            })),
          });
        }
      }

      const updated = await tx.menuItem.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.priceIdr !== undefined ? { priceIdr: input.priceIdr } : {}),
          ...(input.pricingMode !== undefined
            ? { pricingMode: effectivePricingMode }
            : {}),
          ...(input.pricingMode !== undefined || input.weightUnit !== undefined
            ? { weightUnit: resolvedWeightUnit }
            : {}),
          ...(input.categoryId !== undefined
            ? { categoryId: input.categoryId }
            : {}),
          ...(nextSortOrder !== undefined ? { sortOrder: nextSortOrder } : {}),
          ...(hasImageUpdate ? { imageUrl: nextImageUrl } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: MENU_ITEM_ADMIN_INCLUDE,
      });

      if (categoryChanged) {
        const remainingInOldCategory = await tx.menuItem.findMany({
          where: { storeId: session.storeId, categoryId: existing.categoryId },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true },
        });
        await Promise.all(
          remainingInOldCategory.map((row, index) =>
            tx.menuItem.update({
              where: { id: row.id },
              data: { sortOrder: index + 1 },
            }),
          ),
        );
      }

      return { updated, previousImageUrl: existing.imageUrl };
    });

    // Best-effort cleanup of replaced/removed image only if no other item uses it
    if (
      hasImageUpdate &&
      result.previousImageUrl &&
      result.previousImageUrl !== nextImageUrl
    ) {
      await deleteImageIfUnreferenced(session.storeId, result.previousImageUrl);
    }

    revalidateCatalogPaths();

    return NextResponse.json(toMenuItemAdminDto(result.updated), {
      status: 200,
    });
  } catch (error) {
    if (error instanceof MenuItemRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Menu tidak ditemukan.",
      conflict: "Kategori atau grup varian berubah. Muat ulang halaman.",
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
    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.menuItem.findFirst({
        where: { id, storeId: session.storeId },
        select: { id: true, imageUrl: true, categoryId: true },
      });

      if (!existing) {
        throw new MenuItemRouteError(404, "Menu tidak ditemukan.");
      }

      await tx.menuItem.delete({
        where: { id: existing.id },
      });

      const remainingInCategory = await tx.menuItem.findMany({
        where: { storeId: session.storeId, categoryId: existing.categoryId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true },
      });

      await Promise.all(
        remainingInCategory.map((row, index) =>
          tx.menuItem.update({
            where: { id: row.id },
            data: { sortOrder: index + 1 },
          }),
        ),
      );

      return existing;
    });

    if (deleted.imageUrl) {
      await deleteImageIfUnreferenced(session.storeId, deleted.imageUrl);
    }

    revalidateCatalogPaths();

    return NextResponse.json({ deletedId: deleted.id }, { status: 200 });
  } catch (error) {
    if (error instanceof MenuItemRouteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Menu tidak ditemukan.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
