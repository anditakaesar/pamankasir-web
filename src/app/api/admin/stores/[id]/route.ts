import { NextResponse, type NextRequest } from "next/server";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { SYSTEM_ROLE_KEYS } from "@/lib/rbac/permissions";
import { updateStoreSchema } from "@/lib/rbac/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const { id } = await context.params;
  const existing = await prisma.store.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Toko tidak ditemukan." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data toko tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateStoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data toko tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  try {
    const updated = await prisma.store.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            memberships: true,
            roles: true,
          },
        },
        memberships: {
          where: {
            isActive: true,
            user: { isActive: true, isSuperAdmin: false },
            roles: {
              some: {
                role: {
                  systemKey: SYSTEM_ROLE_KEYS.OWNER,
                },
              },
            },
          },
          select: { userId: true },
        },
      },
    });

    return NextResponse.json(
      {
        id: updated.id,
        name: updated.name,
        address: updated.address,
        phone: updated.phone,
        isActive: updated.isActive,
        memberCount: updated._count.memberships,
        activeOwnerCount: updated.memberships.length,
        roleCount: updated._count.roles,
        createdAt: updated.createdAt.toISOString(),
      },
      { status: 200 },
    );
  } catch (error) {
    const mapped = mapPrismaError(error, {
      notFound: "Toko tidak ditemukan.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
