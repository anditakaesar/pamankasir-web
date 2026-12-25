import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import {
  MENU_ITEM_ADMIN_INCLUDE,
  toMenuItemAdminDto,
} from "@/lib/menu/queries";
import { revalidateCatalogPaths } from "@/lib/menu/revalidate";
import { updateMenuItemStatusSchema } from "@/lib/rbac/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission([
    "menu:toggle_status",
    "menu:manage",
  ]);
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { id } = await context.params;
  const existing = await prisma.menuItem.findFirst({
    where: { id, storeId: session.storeId },
    select: { id: true },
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
      { error: "Format data status menu tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateMenuItemStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Status aktif menu tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.menuItem.update({
      where: { id: existing.id },
      data: { isActive: parsed.data.isActive },
      include: MENU_ITEM_ADMIN_INCLUDE,
    });

    revalidateCatalogPaths();

    return NextResponse.json(toMenuItemAdminDto(updated), { status: 200 });
  } catch (error) {
    const mapped = mapPrismaError(error, {
      notFound: "Menu tidak ditemukan.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
