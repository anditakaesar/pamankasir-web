import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  isPermissionCode,
  OWNER_REQUIRED_PERMISSIONS,
  SYSTEM_ROLE_KEYS,
  type PermissionCode,
} from "@/lib/rbac/permissions";

export class RbacError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "RbacError";
    this.status = status;
  }
}

export interface RoleSummary {
  id: string;
  name: string;
  isSystem: boolean;
  systemKey: string | null;
}

export interface StoreAccess {
  storeId: string;
  storeName: string;
  roles: RoleSummary[];
  permissions: Set<PermissionCode>;
  isOwner: boolean;
}

export type PermissionCollection =
  ReadonlySet<PermissionCode> | readonly PermissionCode[];

function toPermissionSet(
  permissions: PermissionCollection,
): ReadonlySet<PermissionCode> {
  return permissions instanceof Set
    ? permissions
    : new Set<PermissionCode>(permissions);
}

/**
 * Resolves live store membership, active status, roles, and effective permissions
 * directly from PostgreSQL. Returns null if the user, store, or membership is
 * missing, inactive, or belongs to a Platform Super Admin.
 */
export async function resolveStoreAccess(
  userId: string,
): Promise<StoreAccess | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      isActive: true,
      isSuperAdmin: true,
      membership: {
        select: {
          storeId: true,
          isActive: true,
          store: {
            select: {
              id: true,
              name: true,
              isActive: true,
            },
          },
          roles: {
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
                        select: {
                          code: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (
    !user ||
    !user.isActive ||
    user.isSuperAdmin ||
    !user.membership ||
    !user.membership.isActive ||
    !user.membership.store.isActive
  ) {
    return null;
  }

  const roles: RoleSummary[] = [];
  const permissions = new Set<PermissionCode>();
  let isOwner = false;

  for (const userRole of user.membership.roles) {
    const role = userRole.role;
    roles.push({
      id: role.id,
      name: role.name,
      isSystem: role.isSystem,
      systemKey: role.systemKey,
    });

    if (role.systemKey === SYSTEM_ROLE_KEYS.OWNER) {
      isOwner = true;
    }

    for (const rp of role.permissions) {
      if (isPermissionCode(rp.permission.code)) {
        permissions.add(rp.permission.code);
      }
    }
  }

  return {
    storeId: user.membership.storeId,
    storeName: user.membership.store.name,
    roles,
    permissions,
    isOwner,
  };
}

export function hasPermission(
  permissions: PermissionCollection,
  required: PermissionCode,
): boolean {
  return toPermissionSet(permissions).has(required);
}

export function hasAnyPermission(
  permissions: PermissionCollection,
  codes: readonly PermissionCode[],
): boolean {
  const permSet = toPermissionSet(permissions);
  return codes.some((code) => permSet.has(code));
}

const SETTINGS_ROUTE_PRIORITY: ReadonlyArray<{
  permission: PermissionCode;
  href: string;
}> = [
  { permission: "settings:store", href: "/pengaturan/profil-toko" },
  { permission: "settings:charges", href: "/pengaturan/biaya-tambahan" },
  { permission: "settings:printer", href: "/pengaturan/printer" },
  { permission: "members:manage", href: "/pengaturan/pengguna" },
  { permission: "roles:manage", href: "/pengaturan/peran" },
];

const STORE_ROUTE_PRIORITY: ReadonlyArray<{
  permission: PermissionCode;
  href: string;
}> = [
  { permission: "pos:access", href: "/kasir" },
  { permission: "orders:read", href: "/pesanan" },
  { permission: "menu:read", href: "/menu" },
  ...SETTINGS_ROUTE_PRIORITY,
];

export function getFirstAllowedSettingsRoute(
  permissions: PermissionCollection,
): string | null {
  const permSet = toPermissionSet(permissions);
  for (const entry of SETTINGS_ROUTE_PRIORITY) {
    if (permSet.has(entry.permission)) {
      return entry.href;
    }
  }
  return null;
}

export function getFirstAllowedStoreRoute(
  permissions: PermissionCollection,
): string | null {
  const permSet = toPermissionSet(permissions);
  for (const entry of STORE_ROUTE_PRIORITY) {
    if (permSet.has(entry.permission)) {
      return entry.href;
    }
  }
  return null;
}

export function assertNotLastActiveOwnerCount(
  targetIsActiveOwner: boolean,
  otherActiveOwnerCount: number,
): void {
  if (targetIsActiveOwner && otherActiveOwnerCount <= 0) {
    throw new RbacError(
      409,
      "Toko harus memiliki minimal 1 Owner aktif. Tidak dapat mencabut atau menonaktifkan Owner terakhir.",
    );
  }
}

/**
 * Ensures a store keeps at least 1 active Owner (User.isActive = true,
 * StoreMembership.isActive = true, and Role.systemKey = "OWNER").
 */
export async function assertNotLastActiveOwner(
  tx: Prisma.TransactionClient,
  storeId: string,
  targetUserId: string,
): Promise<void> {
  // Serialize concurrent owner removals/deactivations per store under READ COMMITTED.
  await tx.$executeRaw`SELECT 1 FROM "Store" WHERE "id" = ${storeId} FOR UPDATE`;

  const targetOwnerMembership = await tx.storeMembership.findFirst({
    where: {
      storeId,
      userId: targetUserId,
      isActive: true,
      user: { isActive: true, isSuperAdmin: false },
      roles: {
        some: {
          role: {
            storeId,
            systemKey: SYSTEM_ROLE_KEYS.OWNER,
          },
        },
      },
    },
    select: { userId: true },
  });

  if (!targetOwnerMembership) {
    return;
  }

  const otherActiveOwnerCount = await tx.storeMembership.count({
    where: {
      storeId,
      userId: { not: targetUserId },
      isActive: true,
      user: { isActive: true, isSuperAdmin: false },
      roles: {
        some: {
          role: {
            storeId,
            systemKey: SYSTEM_ROLE_KEYS.OWNER,
          },
        },
      },
    },
  });

  assertNotLastActiveOwnerCount(true, otherActiveOwnerCount);
}

export function assertSystemRoleProtected(input: {
  isSystem: boolean;
  systemKey: string | null;
  isDelete?: boolean;
  currentName?: string;
  nextName?: string;
  nextPermissionCodes?: readonly PermissionCode[];
}): void {
  if (input.isDelete && input.isSystem) {
    throw new RbacError(400, "Peran bawaan sistem tidak dapat dihapus.");
  }

  if (
    input.isSystem &&
    input.currentName !== undefined &&
    input.nextName !== undefined &&
    input.nextName.trim() !== input.currentName.trim()
  ) {
    throw new RbacError(400, "Nama peran bawaan sistem tidak dapat diubah.");
  }

  if (
    input.systemKey === SYSTEM_ROLE_KEYS.OWNER &&
    input.nextPermissionCodes !== undefined
  ) {
    const nextSet = new Set(input.nextPermissionCodes);
    const missingRequired = OWNER_REQUIRED_PERMISSIONS.filter(
      (code) => !nextSet.has(code),
    );
    if (missingRequired.length > 0) {
      throw new RbacError(
        400,
        `Peran Owner wajib tetap memiliki hak akses: ${missingRequired.join(", ")}.`,
      );
    }
  }
}

export function collectRolePermissionCodes(
  roles: ReadonlyArray<{
    permissions: ReadonlyArray<{ permission: { code: string } }>;
  }>,
): PermissionCode[] {
  const codes = new Set<PermissionCode>();
  for (const role of roles) {
    for (const rp of role.permissions) {
      if (isPermissionCode(rp.permission.code)) {
        codes.add(rp.permission.code);
      }
    }
  }
  return Array.from(codes);
}

export function assertCanManageMember(input: {
  actorIsOwner: boolean;
  actorPermissions?: PermissionCollection;
  targetIsOwner?: boolean;
  currentRoleSystemKeys?: ReadonlyArray<string | null>;
  nextRoleSystemKeys?: ReadonlyArray<string | null>;
  currentRolePermissionCodes?: readonly PermissionCode[];
  nextRolePermissionCodes?: readonly PermissionCode[];
}): void {
  if (input.actorIsOwner) {
    return;
  }

  if (input.targetIsOwner) {
    throw new RbacError(
      403,
      "Hanya Owner yang dapat mengubah atau menonaktifkan akun Owner.",
    );
  }

  const touchesOwnerRole =
    input.currentRoleSystemKeys?.includes(SYSTEM_ROLE_KEYS.OWNER) ||
    input.nextRoleSystemKeys?.includes(SYSTEM_ROLE_KEYS.OWNER);

  if (touchesOwnerRole) {
    throw new RbacError(
      403,
      "Hanya Owner yang dapat menetapkan atau mencabut peran Owner.",
    );
  }

  if (input.actorPermissions) {
    const actorSet = toPermissionSet(input.actorPermissions);

    if (input.currentRolePermissionCodes) {
      const unheldCurrent = input.currentRolePermissionCodes.filter(
        (code) => !actorSet.has(code),
      );
      if (unheldCurrent.length > 0) {
        throw new RbacError(
          403,
          "Anda tidak dapat mengubah pengguna yang memiliki hak akses di luar izin Anda.",
        );
      }
    }

    if (input.nextRolePermissionCodes) {
      const unheldNext = input.nextRolePermissionCodes.filter(
        (code) => !actorSet.has(code),
      );
      if (unheldNext.length > 0) {
        throw new RbacError(
          403,
          `Anda tidak dapat memberikan peran dengan hak akses yang tidak Anda miliki: ${unheldNext.join(", ")}.`,
        );
      }
    }
  }
}

export function assertCanManageRole(input: {
  actorIsOwner: boolean;
  actorPermissions: PermissionCollection;
  targetSystemKey: string | null;
  currentPermissionCodes?: readonly PermissionCode[];
  nextPermissionCodes?: readonly PermissionCode[];
}): void {
  if (input.actorIsOwner) {
    return;
  }

  if (input.targetSystemKey === SYSTEM_ROLE_KEYS.OWNER) {
    throw new RbacError(403, "Hanya Owner yang dapat mengubah peran Owner.");
  }

  const actorSet = toPermissionSet(input.actorPermissions);

  if (input.currentPermissionCodes) {
    const unheldCurrent = input.currentPermissionCodes.filter(
      (code) => !actorSet.has(code),
    );
    if (unheldCurrent.length > 0) {
      throw new RbacError(
        403,
        "Anda tidak dapat mengubah peran yang memiliki hak akses di luar izin Anda.",
      );
    }
  }

  if (input.nextPermissionCodes) {
    const unheldNext = input.nextPermissionCodes.filter(
      (code) => !actorSet.has(code),
    );
    if (unheldNext.length > 0) {
      throw new RbacError(
        403,
        `Anda tidak dapat memberikan hak akses yang tidak Anda miliki: ${unheldNext.join(", ")}.`,
      );
    }
  }
}
