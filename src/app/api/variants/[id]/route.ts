import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  toVariantGroupAdminDto,
  VARIANT_GROUP_ADMIN_INCLUDE,
} from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import {
  normalizeSelectionBounds,
  upsertVariantGroupSchema,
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
  const existing = await prisma.variantGroup.findFirst({
    where: { id, storeId: session.storeId },
    select: {
      id: true,
      options: {
        select: { id: true },
      },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Grup varian tidak ditemukan." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data varian tidak valid." },
      { status: 400 },
    );
  }

  const parsed = upsertVariantGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data varian tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const existingOptionIds = new Set(existing.options.map((opt) => opt.id));
  const incomingExistingIds = new Set<string>();

  for (const opt of input.options) {
    if (opt.id) {
      if (!existingOptionIds.has(opt.id)) {
        return NextResponse.json(
          { error: "Sebagian opsi varian tidak valid untuk grup ini." },
          { status: 400 },
        );
      }
      if (incomingExistingIds.has(opt.id)) {
        return NextResponse.json(
          { error: "Opsi varian mengandung ID duplikat." },
          { status: 400 },
        );
      }
      incomingExistingIds.add(opt.id);
    }
  }

  const bounds = normalizeSelectionBounds(input);
  const toDeleteIds = existing.options
    .map((opt) => opt.id)
    .filter((optId) => !incomingExistingIds.has(optId));

  const updated = await prisma.$transaction(async (tx) => {
    await tx.variantGroup.update({
      where: { id },
      data: {
        name: input.name,
        selectionRule: input.selectionRule,
        minSelect: bounds.minSelect,
        maxSelect: bounds.maxSelect,
      },
    });

    if (toDeleteIds.length > 0) {
      await tx.variantOption.deleteMany({
        where: {
          variantGroupId: id,
          id: { in: toDeleteIds },
        },
      });
    }

    for (const [index, opt] of input.options.entries()) {
      if (opt.id) {
        await tx.variantOption.update({
          where: { id: opt.id },
          data: {
            name: opt.name,
            priceDeltaIdr: opt.priceDeltaIdr,
            sortOrder: index + 1,
          },
        });
      } else {
        await tx.variantOption.create({
          data: {
            variantGroupId: id,
            name: opt.name,
            priceDeltaIdr: opt.priceDeltaIdr,
            sortOrder: index + 1,
          },
        });
      }
    }

    return tx.variantGroup.findUniqueOrThrow({
      where: { id },
      include: VARIANT_GROUP_ADMIN_INCLUDE,
    });
  });

  revalidateCatalogPaths();

  return NextResponse.json(toVariantGroupAdminDto(updated), { status: 200 });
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
  const existing = await prisma.variantGroup.findFirst({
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
      { error: "Grup varian tidak ditemukan." },
      { status: 404 },
    );
  }

  if (existing._count.menuItems > 0) {
    return NextResponse.json(
      {
        error: `Grup varian masih digunakan oleh ${existing._count.menuItems} menu. Lepaskan tautan menu terlebih dahulu.`,
      },
      { status: 409 },
    );
  }

  await prisma.variantGroup.delete({ where: { id: existing.id } });

  revalidateCatalogPaths();

  return NextResponse.json({ deletedId: existing.id }, { status: 200 });
}
