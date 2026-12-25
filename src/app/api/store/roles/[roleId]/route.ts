import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { isPermissionCode } from "@/lib/rbac/permissions";
import { upsertRoleSchema } from "@/lib/rbac/schemas";
import {
  assertCanManageRole,
  assertSystemRoleProtected,
  RbacError,
} from "@/lib/rbac/service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ roleId: string }> },
) {
  const guard = await requireApiPermission("roles:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { roleId } = await context.params;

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
      const existing = await tx.role.findFirst({
        where: { id: roleId, storeId: session.storeId },
        select: {
          id: true,
          name: true,
          isSystem: true,
          systemKey: true,
          permissions: {
            select: { permission: { select: { code: true } } },
          },
        },
      });

      if (!existing) {
        throw new RbacError(404, "Peran tidak ditemukan.");
      }

      const currentPermissionCodes = existing.permissions
        .map((rp) => rp.permission.code)
        .filter(isPermissionCode);

      assertSystemRoleProtected({
        isSystem: existing.isSystem,
        systemKey: existing.systemKey,
        currentName: existing.name,
        nextName: input.name,
        nextPermissionCodes: input.permissionCodes,
      });
      assertCanManageRole({
        actorIsOwner: session.isOwner,
        actorPermissions: session.permissions,
        targetSystemKey: existing.systemKey,
        currentPermissionCodes,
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

      return tx.role.update({
        where: { id: existing.id },
        data: { name: input.name },
        select: {
          id: true,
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
    });

    return NextResponse.json(
      {
        id: updated.id,
        name: updated.name,
        isSystem: updated.isSystem,
        systemKey: updated.systemKey,
        permissionCodes: updated.permissions
          .map((rp) => rp.permission.code)
          .filter(isPermissionCode),
        memberCount: updated._count.userRoles,
        createdAt: updated.createdAt.toISOString(),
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
  context: { params: Promise<{ roleId: string }> },
) {
  const guard = await requireApiPermission("roles:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { roleId } = await context.params;

  try {
    const deletedId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${session.storeId} FOR UPDATE`;

      const existing = await tx.role.findFirst({
        where: { id: roleId, storeId: session.storeId },
        select: {
          id: true,
          isSystem: true,
          systemKey: true,
          permissions: {
            select: { permission: { select: { code: true } } },
          },
          _count: {
            select: { userRoles: true },
          },
        },
      });

      if (!existing) {
        throw new RbacError(404, "Peran tidak ditemukan.");
      }

      const currentPermissionCodes = existing.permissions
        .map((rp) => rp.permission.code)
        .filter(isPermissionCode);

      assertSystemRoleProtected({
        isSystem: existing.isSystem,
        systemKey: existing.systemKey,
        isDelete: true,
      });
      assertCanManageRole({
        actorIsOwner: session.isOwner,
        actorPermissions: session.permissions,
        targetSystemKey: existing.systemKey,
        currentPermissionCodes,
      });

      if (existing._count.userRoles > 0) {
        throw new RbacError(
          409,
          `Peran masih digunakan oleh ${existing._count.userRoles} pengguna. Pindahkan pengguna ke peran lain terlebih dahulu.`,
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
