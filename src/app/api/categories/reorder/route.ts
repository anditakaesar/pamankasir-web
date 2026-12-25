import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { CATEGORY_ADMIN_INCLUDE, toCategoryAdminDto } from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import { reorderCategoriesSchema } from "@/lib/menu/schemas";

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
      { error: "Format urutan kategori tidak valid." },
      { status: 400 },
    );
  }

  const parsed = reorderCategoriesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Urutan kategori tidak valid.",
      },
      { status: 400 },
    );
  }

  const { orderedIds } = parsed.data;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const storeCategories = await tx.category.findMany({
        where: { storeId: session.storeId },
        select: { id: true },
      });

      const storeIdSet = new Set(storeCategories.map((c) => c.id));
      if (
        orderedIds.length !== storeIdSet.size ||
        !orderedIds.every((catId) => storeIdSet.has(catId))
      ) {
        return null;
      }

      await Promise.all(
        orderedIds.map((catId, index) =>
          tx.category.update({
            where: { id: catId },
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

    if (!updated) {
      return NextResponse.json(
        {
          error:
            "Daftar kategori tidak sesuai dengan data terbaru. Muat ulang halaman.",
        },
        { status: 400 },
      );
    }

    revalidateCatalogPaths();

    return NextResponse.json(updated.map(toCategoryAdminDto), { status: 200 });
  } catch (error) {
    const mapped = mapPrismaError(error, {
      notFound: "Sebagian kategori tidak ditemukan. Muat ulang halaman.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
