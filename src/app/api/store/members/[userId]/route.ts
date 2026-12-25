import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { SYSTEM_ROLE_KEYS } from "@/lib/rbac/permissions";
import { updateMemberSchema } from "@/lib/rbac/schemas";
import {
  assertCanManageMember,
  assertNotLastActiveOwner,
  RbacError,
} from "@/lib/rbac/service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const guard = await requireApiPermission("members:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const { userId } = await context.params;
  const targetMembership = await prisma.storeMembership.findFirst({
    where: {
      storeId: session.storeId,
      userId,
      user: { isSuperAdmin: false },
    },
    select: {
      userId: true,
      isActive: true,
      roles: {
        select: {
          role: {
            select: {
              id: true,
              systemKey: true,
            },
          },
        },
      },
    },
  });

  if (!targetMembership) {
    return NextResponse.json(
      { error: "Pengguna toko tidak ditemukan." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data pengguna tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateMemberSchema.safeParse(body);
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
  const currentRoleSystemKeys = targetMembership.roles.map(
    (r) => r.role.systemKey,
  );
  const targetIsOwner = currentRoleSystemKeys.includes(SYSTEM_ROLE_KEYS.OWNER);

  const nextRoles =
    input.roleIds !== undefined
      ? await prisma.role.findMany({
          where: {
            storeId: session.storeId,
            id: { in: input.roleIds },
          },
          select: { id: true, name: true, isSystem: true, systemKey: true },
        })
      : undefined;

  if (nextRoles && input.roleIds && nextRoles.length !== input.roleIds.length) {
    return NextResponse.json(
      { error: "Sebagian peran tidak valid untuk toko ini." },
      { status: 400 },
    );
  }

  try {
    assertCanManageMember({
      actorIsOwner: session.isOwner,
      targetIsOwner,
      currentRoleSystemKeys,
      nextRoleSystemKeys: nextRoles?.map((r) => r.systemKey),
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

  const passwordHash = input.password
    ? await hashPassword(input.password)
    : undefined;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const deactivating = input.isActive === false;
      const removingOwnerRole =
        nextRoles !== undefined &&
        !nextRoles.some((r) => r.systemKey === SYSTEM_ROLE_KEYS.OWNER);

      if (deactivating || removingOwnerRole) {
        await assertNotLastActiveOwner(tx, session.storeId, userId);
      }

      if (nextRoles !== undefined) {
        await tx.userStoreRole.deleteMany({
          where: { storeId: session.storeId, userId },
        });
        if (nextRoles.length > 0) {
          await tx.userStoreRole.createMany({
            data: nextRoles.map((role) => ({
              storeId: session.storeId,
              userId,
              roleId: role.id,
            })),
          });
        }
      }

      if (input.name !== undefined || passwordHash !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(passwordHash !== undefined ? { passwordHash } : {}),
          },
        });
      }

      const membership = await tx.storeMembership.update({
        where: {
          storeId_userId: {
            storeId: session.storeId,
            userId,
          },
        },
        data: {
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        select: {
          userId: true,
          isActive: true,
          createdAt: true,
          user: {
            select: {
              name: true,
              email: true,
              isActive: true,
            },
          },
          roles: {
            orderBy: { role: { name: "asc" } },
            select: {
              role: {
                select: {
                  id: true,
                  name: true,
                  isSystem: true,
                  systemKey: true,
                },
              },
            },
          },
        },
      });

      return {
        userId: membership.userId,
        name: membership.user.name,
        email: membership.user.email,
        userIsActive: membership.user.isActive,
        membershipIsActive: membership.isActive,
        roles: membership.roles.map((r) => r.role),
        createdAt: membership.createdAt.toISOString(),
      };
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    if (error instanceof RbacError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    throw error;
  }
}
