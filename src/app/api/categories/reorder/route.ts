import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { CATEGORY_ADMIN_INCLUDE, toCategoryAdminDto } from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import { reorderCategoriesSchema } from "@/lib/menu/schemas";

export async function PATCH(request: NextRequest) {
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
  const storeCategories = await prisma.category.findMany({
    where: { storeId: session.storeId },
    select: { id: true },
  });

  const storeIdSet = new Set(storeCategories.map((c) => c.id));
  if (
    orderedIds.length !== storeIdSet.size ||
    !orderedIds.every((catId) => storeIdSet.has(catId))
  ) {
    return NextResponse.json(
      {
        error:
          "Daftar kategori tidak sesuai dengan data terbaru. Muat ulang halaman.",
      },
      { status: 400 },
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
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

  revalidateCatalogPaths();

  return NextResponse.json(updated.map(toCategoryAdminDto), { status: 200 });
}
