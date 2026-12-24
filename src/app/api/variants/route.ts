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

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const rows = await prisma.variantGroup.findMany({
    where: { storeId: session.storeId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: VARIANT_GROUP_ADMIN_INCLUDE,
  });

  return NextResponse.json(rows.map(toVariantGroupAdminDto), { status: 200 });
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
  const bounds = normalizeSelectionBounds(input);

  const created = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.variantGroup.count({
      where: { storeId: session.storeId },
    });

    return tx.variantGroup.create({
      data: {
        storeId: session.storeId,
        name: input.name,
        selectionRule: input.selectionRule,
        minSelect: bounds.minSelect,
        maxSelect: bounds.maxSelect,
        sortOrder: existingCount + 1,
        options: {
          create: input.options.map((opt, index) => ({
            name: opt.name,
            priceDeltaIdr: opt.priceDeltaIdr,
            sortOrder: index + 1,
          })),
        },
      },
      include: VARIANT_GROUP_ADMIN_INCLUDE,
    });
  });

  revalidateCatalogPaths();

  return NextResponse.json(toVariantGroupAdminDto(created), { status: 201 });
}
