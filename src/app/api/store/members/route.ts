import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { isPermissionCode } from "@/lib/rbac/permissions";
import { createMemberSchema } from "@/lib/rbac/schemas";
import {
  assertCanManageMember,
  collectRolePermissionCodes,
  RbacError,
} from "@/lib/rbac/service";
import { listStoreMembers } from "@/lib/settings/store-rbac-queries";

export async function GET() {
  const guard = await requireApiPermission("members:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const members = await listStoreMembers(session.storeId);
  return NextResponse.json(members, { status: 200 });
}

export async function POST(request: NextRequest) {
  const guard = await requireApiPermission("members:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data pengguna tidak valid." },
      { status: 400 },
    );
  }

  const parsed = createMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const [roles, existingEmail] = await Promise.all([
    prisma.role.findMany({
      where: {
        storeId: session.storeId,
        id: { in: input.roleIds },
      },
      select: {
        id: true,
        name: true,
        isSystem: true,
        systemKey: true,
        permissions: {
          select: {
            permission: {
              select: { code: true },
            },
          },
        },
      },
    }),
    prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    }),
  ]);

  if (existingEmail) {
    return NextResponse.json(
      { error: "Email sudah terdaftar." },
      { status: 409 },
    );
  }
  if (roles.length !== input.roleIds.length) {
    return NextResponse.json(
      { error: "Sebagian peran tidak valid untuk toko ini." },
      { status: 400 },
    );
  }

  try {
    assertCanManageMember({
      actorIsOwner: session.isOwner,
      actorPermissions: session.permissions,
      nextRoleSystemKeys: roles.map((r) => r.systemKey),
      nextRolePermissionCodes: collectRolePermissionCodes(roles),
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

  const passwordHash = await hashPassword(input.password);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          isSuperAdmin: false,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
        },
      });

      const membership = await tx.storeMembership.create({
        data: {
          storeId: session.storeId,
          userId: user.id,
          isActive: true,
        },
        select: { createdAt: true },
      });

      await tx.userStoreRole.createMany({
        data: roles.map((role) => ({
          storeId: session.storeId,
          userId: user.id,
          roleId: role.id,
        })),
      });

      return {
        userId: user.id,
        name: user.name,
        email: user.email,
        userIsActive: user.isActive,
        membershipIsActive: true,
        roles: roles.map((r) => ({
          id: r.id,
          name: r.name,
          isSystem: r.isSystem,
          systemKey: r.systemKey,
          permissionCodes: r.permissions
            .map((rp) => rp.permission.code)
            .filter(isPermissionCode),
        })),
        createdAt: membership.createdAt.toISOString(),
      };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Email sudah terdaftar." },
        { status: 409 },
      );
    }
    throw error;
  }
}
