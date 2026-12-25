import { prisma } from "@/lib/db";
import { isPermissionCode, type PermissionCode } from "@/lib/rbac/permissions";

export interface StoreMemberRoleDto {
  id: string;
  name: string;
  isSystem: boolean;
  systemKey: string | null;
  permissionCodes: PermissionCode[];
}

export interface StoreMemberDto {
  userId: string;
  name: string | null;
  email: string;
  userIsActive: boolean;
  membershipIsActive: boolean;
  roles: StoreMemberRoleDto[];
  createdAt: string;
}

export interface StoreRoleDto {
  id: string;
  name: string;
  isSystem: boolean;
  systemKey: string | null;
  permissionCodes: PermissionCode[];
  memberCount: number;
  createdAt: string;
}

export async function listStoreMembers(
  storeId: string,
): Promise<StoreMemberDto[]> {
  const memberships = await prisma.storeMembership.findMany({
    where: {
      storeId,
      user: { isSuperAdmin: false },
    },
    orderBy: { createdAt: "asc" },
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
              permissions: {
                select: {
                  permission: {
                    select: { code: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return memberships.map((m) => ({
    userId: m.userId,
    name: m.user.name,
    email: m.user.email,
    userIsActive: m.user.isActive,
    membershipIsActive: m.isActive,
    roles: m.roles.map((r) => ({
      id: r.role.id,
      name: r.role.name,
      isSystem: r.role.isSystem,
      systemKey: r.role.systemKey,
      permissionCodes: r.role.permissions
        .map((rp) => rp.permission.code)
        .filter(isPermissionCode),
    })),
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function listStoreRoles(storeId: string): Promise<StoreRoleDto[]> {
  const roles = await prisma.role.findMany({
    where: { storeId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      isSystem: true,
      systemKey: true,
      createdAt: true,
      permissions: {
        select: {
          permission: {
            select: { code: true },
          },
        },
      },
      _count: {
        select: { userRoles: true },
      },
    },
  });

  return roles.map((r) => ({
    id: r.id,
    name: r.name,
    isSystem: r.isSystem,
    systemKey: r.systemKey,
    permissionCodes: r.permissions
      .map((rp) => rp.permission.code)
      .filter(isPermissionCode),
    memberCount: r._count.userRoles,
    createdAt: r.createdAt.toISOString(),
  }));
}
