import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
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

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const rows = await prisma.menuItem.findMany({
    where: { storeId: session.storeId },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    include: MENU_ITEM_ADMIN_INCLUDE,
  });

  return NextResponse.json(rows.map(toMenuItemAdminDto), { status: 200 });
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

  const [category, variantGroupsCount] = await Promise.all([
    prisma.category.findFirst({
      where: { id: input.categoryId, storeId: session.storeId },
      select: { id: true },
    }),
    uniqueVariantGroupIds.length > 0
      ? prisma.variantGroup.count({
          where: {
            storeId: session.storeId,
            id: { in: uniqueVariantGroupIds },
          },
        })
      : Promise.resolve(0),
  ]);

  if (!category) {
    return NextResponse.json(
      { error: "Kategori tidak ditemukan." },
      { status: 404 },
    );
  }

  if (variantGroupsCount !== uniqueVariantGroupIds.length) {
    return NextResponse.json(
      { error: "Sebagian grup varian tidak ditemukan." },
      { status: 400 },
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    return tx.menuItem.create({
      data: {
        storeId: session.storeId,
        categoryId: input.categoryId,
        name: input.name,
        description: input.description,
        priceIdr: input.priceIdr,
        imageUrl,
        isActive: input.isActive,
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
}
