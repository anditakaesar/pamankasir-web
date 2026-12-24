import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { CATEGORY_ADMIN_INCLUDE, toCategoryAdminDto } from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import {
  computeNormalizedCategoryOrder,
  updateCategorySchema,
} from "@/lib/menu/schemas";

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
  const existing = await prisma.category.findFirst({
    where: { id, storeId: session.storeId },
    select: { id: true, sortOrder: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Kategori tidak ditemukan." },
      { status: 404 },
    );
  }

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

  const updatedCategories = await prisma.$transaction(async (tx) => {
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
  const existing = await prisma.category.findFirst({
    where: { id, storeId: session.storeId },
    select: {
      id: true,
      _count: {
        select: { menuItems: true },
      },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Kategori tidak ditemukan." },
      { status: 404 },
    );
  }

  if (existing._count.menuItems > 0) {
    return NextResponse.json(
      {
        error: `Kategori masih digunakan oleh ${existing._count.menuItems} menu. Pindahkan menu terlebih dahulu.`,
      },
      { status: 409 },
    );
  }

  const remaining = await prisma.$transaction(async (tx) => {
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
      deletedId: existing.id,
      categories: remaining.map(toCategoryAdminDto),
    },
    { status: 200 },
  );
}
