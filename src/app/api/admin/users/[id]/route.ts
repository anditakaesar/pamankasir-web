import { NextResponse, type NextRequest } from "next/server";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { mapPrismaError } from "@/lib/db/prisma-errors";
import { hashPassword } from "@/lib/password";
import { SYSTEM_ROLE_KEYS } from "@/lib/rbac/permissions";
import { adminUpdateUserSchema } from "@/lib/rbac/schemas";
import { assertNotLastActiveOwner, RbacError } from "@/lib/rbac/service";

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
      { error: "Format data pengguna tidak valid." },
      { status: 400 },
    );
  }

  const parsed = adminUpdateUserSchema.safeParse(body);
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
  const passwordHash = input.password
    ? await hashPassword(input.password)
    : undefined;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({
        where: { id, isSuperAdmin: false },
        select: {
          id: true,
          isActive: true,
          membership: {
            select: {
              storeId: true,
              isActive: true,
            },
          },
        },
      });

      if (!target || !target.membership) {
        throw new RbacError(404, "Pengguna toko tidak ditemukan.");
      }

      const storeId = target.membership.storeId;
      await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${storeId} FOR UPDATE`;

      const nextRoles =
        input.roleIds !== undefined
          ? await tx.role.findMany({
              where: { storeId, id: { in: input.roleIds } },
              select: {
                id: true,
                name: true,
                isSystem: true,
                systemKey: true,
              },
            })
          : undefined;

      if (
        nextRoles &&
        input.roleIds &&
        nextRoles.length !== input.roleIds.length
      ) {
        throw new RbacError(
          400,
          "Sebagian peran tidak valid untuk toko pengguna ini.",
        );
      }

      const deactivating =
        input.isActive === false || input.membershipIsActive === false;
      const removingOwnerRole =
        nextRoles !== undefined &&
        !nextRoles.some((r) => r.systemKey === SYSTEM_ROLE_KEYS.OWNER);

      if (deactivating || removingOwnerRole) {
        await assertNotLastActiveOwner(tx, storeId, target.id);
      }

      if (nextRoles !== undefined) {
        await tx.userStoreRole.deleteMany({
          where: { storeId, userId: target.id },
        });
        if (nextRoles.length > 0) {
          await tx.userStoreRole.createMany({
            data: nextRoles.map((role) => ({
              storeId,
              userId: target.id,
              roleId: role.id,
            })),
          });
        }
      }

      if (input.membershipIsActive !== undefined) {
        await tx.storeMembership.update({
          where: {
            storeId_userId: { storeId, userId: target.id },
          },
          data: { isActive: input.membershipIsActive },
        });
      }

      const user = await tx.user.update({
        where: { id: target.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(passwordHash !== undefined ? { passwordHash } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
          membership: {
            select: {
              storeId: true,
              isActive: true,
              store: {
                select: { name: true, isActive: true },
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
          },
        },
      });

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        storeId: user.membership!.storeId,
        storeName: user.membership!.store.name,
        storeIsActive: user.membership!.store.isActive,
        membershipIsActive: user.membership!.isActive,
        roles: user.membership!.roles.map((r) => r.role),
        createdAt: user.createdAt.toISOString(),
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
    const mapped = mapPrismaError(error, {
      notFound: "Pengguna toko tidak ditemukan.",
    });
    if (mapped) return mapped;
    throw error;
  }
}
