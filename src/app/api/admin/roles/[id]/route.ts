import { NextResponse, type NextRequest } from "next/server";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { isPermissionCode } from "@/lib/rbac/permissions";
import { upsertRoleSchema } from "@/lib/rbac/schemas";
import { assertSystemRoleProtected, RbacError } from "@/lib/rbac/service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data peran tidak valid." },
      { status: 400 },
    );
  }

  const parsed = upsertRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data peran tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          storeId: true,
          isSystem: true,
          systemKey: true,
          store: { select: { name: true } },
        },
      });

      if (!existing) {
        throw new RbacError(404, "Peran tidak ditemukan.");
      }

      assertSystemRoleProtected({
        isSystem: existing.isSystem,
        systemKey: existing.systemKey,
        currentName: existing.name,
        nextName: input.name,
        nextPermissionCodes: input.permissionCodes,
      });

      const permissions = await tx.permission.findMany({
        where: { code: { in: input.permissionCodes } },
        select: { id: true, code: true },
      });

      await tx.rolePermission.deleteMany({
        where: { roleId: existing.id },
      });

      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((p) => ({
            roleId: existing.id,
            permissionId: p.id,
          })),
        });
      }

      const saved = await tx.role.update({
        where: { id: existing.id },
        data: { name: input.name },
        select: {
          id: true,
          storeId: true,
          name: true,
          isSystem: true,
          systemKey: true,
          createdAt: true,
          permissions: {
            select: { permission: { select: { code: true } } },
          },
          _count: { select: { userRoles: true } },
        },
      });

      return { saved, storeName: existing.store.name };
    });

    return NextResponse.json(
      {
        id: updated.saved.id,
        storeId: updated.saved.storeId,
        storeName: updated.storeName,
        name: updated.saved.name,
        isSystem: updated.saved.isSystem,
        systemKey: updated.saved.systemKey,
        permissionCodes: updated.saved.permissions
          .map((rp) => rp.permission.code)
          .filter(isPermissionCode),
        memberCount: updated.saved._count.userRoles,
        createdAt: updated.saved.createdAt.toISOString(),
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof RbacError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Peran tidak ditemukan.",
      conflict: "Nama peran sudah digunakan di toko ini.",
    });
    if (mapped) return mapped;
    throw error;
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const { id } = await context.params;

  try {
    const deletedId = await prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({
        where: { id },
        select: {
          id: true,
          storeId: true,
          isSystem: true,
          systemKey: true,
          _count: { select: { userRoles: true } },
        },
      });

      if (!existing) {
        throw new RbacError(404, "Peran tidak ditemukan.");
      }

      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${existing.storeId} FOR UPDATE`;

      assertSystemRoleProtected({
        isSystem: existing.isSystem,
        systemKey: existing.systemKey,
        isDelete: true,
      });

      const currentCount = await tx.userStoreRole.count({
        where: { roleId: existing.id },
      });
      if (currentCount > 0) {
        throw new RbacError(
          409,
          `Peran masih digunakan oleh ${currentCount} pengguna. Pindahkan pengguna ke peran lain terlebih dahulu.`,
        );
      }

      await tx.role.delete({ where: { id: existing.id } });
      return existing.id;
    });

    return NextResponse.json({ deletedId }, { status: 200 });
  } catch (error) {
    if (error instanceof RbacError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    const mapped = mapPrismaError(error, {
      notFound: "Peran tidak ditemukan.",
      conflict: "Peran masih digunakan oleh pengguna.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
