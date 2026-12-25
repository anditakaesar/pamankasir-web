import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { isPermissionCode } from "@/lib/rbac/permissions";
import { upsertRoleSchema } from "@/lib/rbac/schemas";
import { assertCanManageRole, RbacError } from "@/lib/rbac/service";
import { listStoreRoles } from "@/lib/settings/store-rbac-queries";

export async function GET() {
  const guard = await requireApiPermission("roles:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const roles = await listStoreRoles(session.storeId);
  return NextResponse.json(roles, { status: 200 });
}

export async function POST(request: NextRequest) {
  const guard = await requireApiPermission("roles:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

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
    assertCanManageRole({
      actorIsOwner: session.isOwner,
      actorPermissions: session.permissions,
      targetSystemKey: null,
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
    const created = await prisma.role.create({
      data: {
        storeId: session.storeId,
        name: input.name,
        isSystem: false,
        systemKey: null,
        permissions: {
          createMany: {
            data: permissions.map((p) => ({ permissionId: p.id })),
            skipDuplicates: true,
          },
        },
      },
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

    return NextResponse.json(
      {
        id: created.id,
        name: created.name,
        isSystem: created.isSystem,
        systemKey: created.systemKey,
        permissionCodes: created.permissions
          .map((rp) => rp.permission.code)
          .filter(isPermissionCode),
        memberCount: created._count.userRoles,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 },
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
