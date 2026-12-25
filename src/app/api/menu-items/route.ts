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
  createMenuItemSchema,
  dedupeIds,
  isValidStoreImageUrl,
} from "@/lib/menu/schemas";

class MenuItemCreateError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function GET() {
  const guard = await requireApiPermission(["menu:read", "pos:access"]);
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const rows = await prisma.menuItem.findMany({
    where: { storeId: session.storeId },
    orderBy: [
      { category: { sortOrder: "asc" } },
      { sortOrder: "asc" },
      { name: "asc" },
    ],
    include: MENU_ITEM_ADMIN_INCLUDE,
  });

  return NextResponse.json(rows.map(toMenuItemAdminDto), { status: 200 });
}

export async function POST(request: NextRequest) {
  const guard = await requireApiPermission("menu:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data menu tidak valid." },
      { status: 400 },
    );
  }

  const parsed = createMenuItemSchema.safeParse(body);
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
  const imageUrl = input.imageUrl ? input.imageUrl : null;
  if (imageUrl && !isValidStoreImageUrl(session.storeId, imageUrl)) {
    return NextResponse.json(
      { error: "URL foto produk tidak valid untuk toko ini." },
      { status: 400 },
    );
  }

  const uniqueVariantGroupIds = dedupeIds(input.variantGroupIds);

  try {
    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const [category, variantGroupsCount, maxSortAgg] = await Promise.all([
        tx.category.findFirst({
          where: { id: input.categoryId, storeId: session.storeId },
          select: { id: true },
        }),
        uniqueVariantGroupIds.length > 0
          ? tx.variantGroup.count({
              where: {
                storeId: session.storeId,
                id: { in: uniqueVariantGroupIds },
              },
            })
          : Promise.resolve(0),
        tx.menuItem.aggregate({
          where: {
            storeId: session.storeId,
            categoryId: input.categoryId,
          },
          _max: { sortOrder: true },
        }),
      ]);

      if (!category) {
        throw new MenuItemCreateError(404, "Kategori tidak ditemukan.");
      }

      if (variantGroupsCount !== uniqueVariantGroupIds.length) {
        throw new MenuItemCreateError(
          400,
          "Sebagian grup varian tidak ditemukan.",
        );
      }

      const nextSortOrder = (maxSortAgg._max.sortOrder ?? 0) + 1;

      return tx.menuItem.create({
        data: {
          storeId: session.storeId,
          categoryId: input.categoryId,
          name: input.name,
          description: input.description,
          priceIdr: input.priceIdr,
          pricingMode: input.pricingMode,
          weightUnit: input.weightUnit,
          imageUrl,
          isActive: input.isActive,
          sortOrder: nextSortOrder,
          variantGroups:
            uniqueVariantGroupIds.length > 0
              ? {
                  create: uniqueVariantGroupIds.map((vgId, index) => ({
                    variantGroupId: vgId,
                    sortOrder: index + 1,
                  })),
                }
              : undefined,
        },
        include: MENU_ITEM_ADMIN_INCLUDE,
      });
    });

    revalidateCatalogPaths();

    return NextResponse.json(toMenuItemAdminDto(created), { status: 201 });
  } catch (error) {
    if (error instanceof MenuItemCreateError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      conflict: "Kategori atau grup varian berubah. Muat ulang halaman.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
