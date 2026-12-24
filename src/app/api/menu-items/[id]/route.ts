import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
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
  const existing = await prisma.menuItem.findFirst({
    where: { id, storeId: session.storeId },
    select: { id: true, imageUrl: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Menu tidak ditemukan." },
      { status: 404 },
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

  if (input.categoryId !== undefined) {
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, storeId: session.storeId },
      select: { id: true },
    });
    if (!category) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 },
      );
    }
  }

  const uniqueVariantGroupIds =
    input.variantGroupIds !== undefined
      ? dedupeIds(input.variantGroupIds)
      : undefined;

  if (uniqueVariantGroupIds && uniqueVariantGroupIds.length > 0) {
    const count = await prisma.variantGroup.count({
      where: {
        storeId: session.storeId,
        id: { in: uniqueVariantGroupIds },
      },
    });
    if (count !== uniqueVariantGroupIds.length) {
      return NextResponse.json(
        { error: "Sebagian grup varian tidak ditemukan." },
        { status: 400 },
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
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

    return tx.menuItem.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.priceIdr !== undefined ? { priceIdr: input.priceIdr } : {}),
        ...(input.categoryId !== undefined
          ? { categoryId: input.categoryId }
          : {}),
        ...(hasImageUpdate ? { imageUrl: nextImageUrl } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: MENU_ITEM_ADMIN_INCLUDE,
    });
  });

  // Best-effort cleanup of replaced/removed image after DB commit
  if (
    hasImageUpdate &&
    existing.imageUrl &&
    existing.imageUrl !== nextImageUrl
  ) {
    const storage = getStorageProvider();
    const oldKey = storage.keyFromUrl(session.storeId, existing.imageUrl);
    if (oldKey) {
      await storage.delete(oldKey);
    }
  }

  revalidateCatalogPaths();

  return NextResponse.json(toMenuItemAdminDto(updated), { status: 200 });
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
  const existing = await prisma.menuItem.findFirst({
    where: { id, storeId: session.storeId },
    select: { id: true, imageUrl: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Menu tidak ditemukan." },
      { status: 404 },
    );
  }

  await prisma.menuItem.delete({
    where: { id: existing.id },
  });

  if (existing.imageUrl) {
    const storage = getStorageProvider();
    const oldKey = storage.keyFromUrl(session.storeId, existing.imageUrl);
    if (oldKey) {
      await storage.delete(oldKey);
    }
  }

  revalidateCatalogPaths();

  return NextResponse.json({ deletedId: existing.id }, { status: 200 });
}
