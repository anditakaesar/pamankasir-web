import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { CATEGORY_ADMIN_INCLUDE, toCategoryAdminDto } from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import {
  computeNormalizedCategoryOrder,
  createCategorySchema,
} from "@/lib/menu/schemas";

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const rows = await prisma.category.findMany({
    where: { storeId: session.storeId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: CATEGORY_ADMIN_INCLUDE,
  });

  return NextResponse.json(rows.map(toCategoryAdminDto), { status: 200 });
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
      { error: "Format data kategori tidak valid." },
      { status: 400 },
    );
  }

  const parsed = createCategorySchema.safeParse(body);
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

  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.category.findMany({
      where: { storeId: session.storeId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true },
    });

    const newCat = await tx.category.create({
      data: {
        storeId: session.storeId,
        name: input.name,
        iconKey: input.iconKey,
        colorTone: input.colorTone,
        sortOrder: existing.length + 1,
      },
      select: { id: true },
    });

    const desiredPos = input.sortOrder ?? existing.length + 1;
    const normalizedIds = computeNormalizedCategoryOrder(
      existing.map((c) => c.id),
      newCat.id,
      desiredPos,
    );

    await Promise.all(
      normalizedIds.map((catId, index) =>
        tx.category.update({
          where: { id: catId },
          data: { sortOrder: index + 1 },
        }),
      ),
    );

    return tx.category.findUniqueOrThrow({
      where: { id: newCat.id },
      include: CATEGORY_ADMIN_INCLUDE,
    });
  });

  revalidateCatalogPaths();

  return NextResponse.json(toCategoryAdminDto(created), { status: 201 });
}
