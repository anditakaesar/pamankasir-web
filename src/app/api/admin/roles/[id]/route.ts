import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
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
  const existing = await prisma.role.findUnique({
    where: { id },
    select: {
      id: true,
      storeId: true,
      isSystem: true,
      systemKey: true,
      store: { select: { name: true } },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Peran tidak ditemukan." },
      { status: 404 },
    );
  }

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
    assertSystemRoleProtected({
      isSystem: existing.isSystem,
      systemKey: existing.systemKey,
      nextPermissionCodes: input.permissionCodes,
    });
  } catch (error) {
    if (error instanceof RbacError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    throw error;
  }

  const permissions = await prisma.permission.findMany({
    where: { code: { in: input.permissionCodes } },
    select: { id: true, code: true },
  });

  try {
    const updated = await prisma.$transaction(async (tx) => {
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
    });

    return NextResponse.json(
      {
        id: updated.id,
        storeId: updated.storeId,
        storeName: existing.store.name,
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
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Nama peran sudah digunakan di toko ini." },
        { status: 409 },
      );
    }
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
  const existing = await prisma.role.findUnique({
    where: { id },
    select: { id: true, isSystem: true, systemKey: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Peran tidak ditemukan." },
      { status: 404 },
    );
  }

  try {
    assertSystemRoleProtected({
      isSystem: existing.isSystem,
      systemKey: existing.systemKey,
      isDelete: true,
    });
  } catch (error) {
    if (error instanceof RbacError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    throw error;
  }

  await prisma.role.delete({ where: { id: existing.id } });
  return NextResponse.json({ deletedId: existing.id }, { status: 200 });
}
