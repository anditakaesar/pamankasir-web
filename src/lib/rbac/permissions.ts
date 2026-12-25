import type { Prisma } from "@prisma/client";

export const PERMISSION_MODULES = [
  "KASIR",
  "PESANAN",
  "MENU",
  "PENGATURAN",
  "TIM_PERAN",
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number];

export interface PermissionDefinition {
  code: PermissionCode;
  name: string;
  module: PermissionModule;
}

export const PERMISSION_CODES = [
  "pos:access",
  "orders:read",
  "orders:void",
  "menu:read",
  "menu:toggle_status",
  "menu:manage",
  "settings:printer",
  "settings:charges",
  "settings:store",
  "members:manage",
  "roles:manage",
] as const;

export type PermissionCode = (typeof PERMISSION_CODES)[number];

export const PERMISSIONS: readonly PermissionDefinition[] = [
  {
    code: "pos:access",
    name: "Akses Kasir & Buat Pesanan",
    module: "KASIR",
  },
  {
    code: "orders:read",
    name: "Lihat Riwayat Pesanan",
    module: "PESANAN",
  },
  {
    code: "orders:void",
    name: "Batalkan / Void Pesanan Lunas",
    module: "PESANAN",
  },
  {
    code: "menu:read",
    name: "Lihat Katalog Menu, Kategori & Varian",
    module: "MENU",
  },
  {
    code: "menu:toggle_status",
    name: "Ubah Status Aktif / Habis Menu",
    module: "MENU",
  },
  {
    code: "menu:manage",
    name: "Kelola Menu, Kategori, Varian & Foto",
    module: "MENU",
  },
  {
    code: "settings:printer",
    name: "Pengaturan Printer Thermal",
    module: "PENGATURAN",
  },
  {
    code: "settings:charges",
    name: "Kelola Biaya Tambahan & Pajak",
    module: "PENGATURAN",
  },
  {
    code: "settings:store",
    name: "Pengaturan Profil Toko, WhatsApp & Bahasa",
    module: "PENGATURAN",
  },
  {
    code: "members:manage",
    name: "Kelola Pengguna Toko",
    module: "TIM_PERAN",
  },
  {
    code: "roles:manage",
    name: "Kelola Peran & Hak Akses",
    module: "TIM_PERAN",
  },
] as const;

export const SYSTEM_ROLE_KEYS = {
  OWNER: "OWNER",
  CASHIER: "CASHIER",
} as const;

export type SystemRoleKey =
  (typeof SYSTEM_ROLE_KEYS)[keyof typeof SYSTEM_ROLE_KEYS];

export const OWNER_REQUIRED_PERMISSIONS: readonly PermissionCode[] = [
  "members:manage",
  "roles:manage",
] as const;

export const DEFAULT_OWNER_PERMISSIONS: readonly PermissionCode[] = [
  ...PERMISSION_CODES,
];

export const DEFAULT_CASHIER_PERMISSIONS: readonly PermissionCode[] = [
  "pos:access",
  "orders:read",
  "menu:read",
  "menu:toggle_status",
  "settings:printer",
] as const;

export function isPermissionCode(value: string): value is PermissionCode {
  return (PERMISSION_CODES as readonly string[]).includes(value);
}

/**
 * Ensures the canonical Owner and Cashier system roles exist for a store.
 * Default RolePermission mappings are attached only when a role is newly created
 * so re-running during idempotent seeding never overwrites customized permissions.
 */
export async function seedStoreDefaultRoles(
  tx: Prisma.TransactionClient,
  storeId: string,
): Promise<{ ownerRoleId: string; cashierRoleId: string }> {
  const allPermissions = await tx.permission.findMany({
    select: { id: true, code: true },
  });
  const permissionIdByCode = new Map(
    allPermissions.map((perm) => [perm.code, perm.id]),
  );

  const ensureSystemRole = async (input: {
    systemKey: SystemRoleKey;
    name: string;
    defaultCodes: readonly PermissionCode[];
  }): Promise<string> => {
    const existing = await tx.role.findUnique({
      where: {
        storeId_systemKey: {
          storeId,
          systemKey: input.systemKey,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return existing.id;
    }

    const permissionIds: string[] = [];
    for (const code of input.defaultCodes) {
      const permissionId = permissionIdByCode.get(code);
      if (!permissionId) {
        throw new Error(
          `Canonical permission "${code}" is missing from the Permission table. Run seed or migrations first.`,
        );
      }
      permissionIds.push(permissionId);
    }

    const created = await tx.role.create({
      data: {
        storeId,
        name: input.name,
        isSystem: true,
        systemKey: input.systemKey,
        permissions: {
          createMany: {
            data: permissionIds.map((permissionId) => ({ permissionId })),
            skipDuplicates: true,
          },
        },
      },
      select: { id: true },
    });

    return created.id;
  };

  const ownerRoleId = await ensureSystemRole({
    systemKey: SYSTEM_ROLE_KEYS.OWNER,
    name: "Owner",
    defaultCodes: DEFAULT_OWNER_PERMISSIONS,
  });

  const cashierRoleId = await ensureSystemRole({
    systemKey: SYSTEM_ROLE_KEYS.CASHIER,
    name: "Cashier",
    defaultCodes: DEFAULT_CASHIER_PERMISSIONS,
  });

  return { ownerRoleId, cashierRoleId };
}
