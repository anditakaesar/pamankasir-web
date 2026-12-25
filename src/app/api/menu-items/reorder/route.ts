import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import {
  MENU_ITEM_ADMIN_INCLUDE,
  toMenuItemAdminDto,
} from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import { reorderMenuItemsSchema } from "@/lib/menu/schemas";

export async function PATCH(request: NextRequest) {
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
      { error: "Format urutan menu tidak valid." },
      { status: 400 },
    );
  }

  const parsed = reorderMenuItemsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Urutan menu tidak valid.",
      },
      { status: 400 },
    );
  }

  const { categoryId, orderedIds } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const category = await tx.category.findFirst({
        where: { id: categoryId, storeId: session.storeId },
        select: { id: true },
      });

      if (!category) {
        return { kind: "not_found" as const };
      }

      const categoryItems = await tx.menuItem.findMany({
        where: { storeId: session.storeId, categoryId },
        select: { id: true },
      });

      const itemIdSet = new Set(categoryItems.map((item) => item.id));
      if (
        orderedIds.length !== itemIdSet.size ||
        !orderedIds.every((itemId) => itemIdSet.has(itemId))
      ) {
        return { kind: "stale" as const };
      }

      await Promise.all(
        orderedIds.map((itemId, index) =>
          tx.menuItem.update({
            where: { id: itemId },
            data: { sortOrder: index + 1 },
          }),
        ),
      );

      const updated = await tx.menuItem.findMany({
        where: { storeId: session.storeId, categoryId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: MENU_ITEM_ADMIN_INCLUDE,
      });

      return { kind: "ok" as const, items: updated };
    });

    if (result.kind === "not_found") {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 },
      );
    }

    if (result.kind === "stale") {
      return NextResponse.json(
        {
          error:
            "Daftar menu pada kategori ini tidak sesuai dengan data terbaru. Muat ulang halaman.",
        },
        { status: 400 },
      );
    }

    revalidateCatalogPaths();

    return NextResponse.json(result.items.map(toMenuItemAdminDto), {
      status: 200,
    });
  } catch (error) {
    const mapped = mapPrismaError(error, {
      notFound: "Sebagian menu tidak ditemukan. Muat ulang halaman.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
