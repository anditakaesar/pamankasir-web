import { prisma } from "@/lib/db";
import {
  isPermissionCode,
  SYSTEM_ROLE_KEYS,
  type PermissionCode,
} from "@/lib/rbac/permissions";

export interface AdminStoreDto {
  id: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  memberCount: number;
  activeOwnerCount: number;
  roleCount: number;
  createdAt: string;
}

export interface AdminRoleSummaryDto {
  id: string;
  name: string;
  isSystem: boolean;
  systemKey: string | null;
}

export interface AdminUserDto {
  id: string;
  name: string | null;
  email: string;
  isActive: boolean;
  storeId: string;
  storeName: string;
  storeIsActive: boolean;
  membershipIsActive: boolean;
  roles: AdminRoleSummaryDto[];
  createdAt: string;
}

export interface AdminRoleDto {
  id: string;
  storeId: string;
  storeName: string;
  name: string;
  isSystem: boolean;
  systemKey: string | null;
  permissionCodes: PermissionCode[];
  memberCount: number;
  createdAt: string;
}

export async function listAdminStores(): Promise<AdminStoreDto[]> {
  const stores = await prisma.store.findMany({
    orderBy: { createdAt: "desc" },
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

  return stores.map((store) => ({
    id: store.id,
    name: store.name,
    address: store.address,
    phone: store.phone,
    isActive: store.isActive,
    memberCount: store._count.memberships,
    activeOwnerCount: store.memberships.length,
    roleCount: store._count.roles,
    createdAt: store.createdAt.toISOString(),
  }));
}

export async function listAdminUsers(filters?: {
  storeId?: string;
  search?: string;
}): Promise<AdminUserDto[]> {
  const search = filters?.search?.trim();
  const users = await prisma.user.findMany({
    where: {
      isSuperAdmin: false,
      membership: {
        is: {
          ...(filters?.storeId ? { storeId: filters.storeId } : {}),
        },
      },
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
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
            select: {
              name: true,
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
      },
    },
  });

  return users
    .filter((u) => u.membership !== null)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
      storeId: u.membership!.storeId,
      storeName: u.membership!.store.name,
      storeIsActive: u.membership!.store.isActive,
      membershipIsActive: u.membership!.isActive,
      roles: u.membership!.roles.map((r) => r.role),
      createdAt: u.createdAt.toISOString(),
    }));
}

export async function listAdminRoles(filters?: {
  storeId?: string;
}): Promise<AdminRoleDto[]> {
  const roles = await prisma.role.findMany({
    where: filters?.storeId ? { storeId: filters.storeId } : undefined,
    orderBy: [
      { store: { name: "asc" } },
      { isSystem: "desc" },
      { name: "asc" },
    ],
    select: {
      id: true,
      storeId: true,
      name: true,
      isSystem: true,
      systemKey: true,
      createdAt: true,
      store: {
        select: { name: true },
      },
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

  return roles.map((role) => ({
    id: role.id,
    storeId: role.storeId,
    storeName: role.store.name,
    name: role.name,
    isSystem: role.isSystem,
    systemKey: role.systemKey,
    permissionCodes: role.permissions
      .map((rp) => rp.permission.code)
      .filter(isPermissionCode),
    memberCount: role._count.userRoles,
    createdAt: role.createdAt.toISOString(),
  }));
}
