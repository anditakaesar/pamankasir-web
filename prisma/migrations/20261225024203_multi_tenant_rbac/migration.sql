-- ============================================================
-- M9.1 — Multi-Tenant SaaS & Store-Scoped RBAC
-- Strategy: Expand -> Backfill -> Contract
-- ============================================================

-- 1. EXPAND: Add lifecycle/platform flags and 5 RBAC tables

ALTER TABLE "Store" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "User"
  ADD COLUMN "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "module" TEXT NOT NULL,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "systemKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

CREATE TABLE "StoreMembership" (
    "storeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreMembership_pkey" PRIMARY KEY ("storeId","userId")
);

CREATE TABLE "UserStoreRole" (
    "storeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,

    CONSTRAINT "UserStoreRole_pkey" PRIMARY KEY ("storeId","userId","roleId")
);

-- Indexes & Unique Constraints
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

CREATE UNIQUE INDEX "Role_storeId_id_key" ON "Role"("storeId", "id");
CREATE UNIQUE INDEX "Role_storeId_name_key" ON "Role"("storeId", "name");
CREATE UNIQUE INDEX "Role_storeId_systemKey_key" ON "Role"("storeId", "systemKey");
CREATE INDEX "Role_storeId_idx" ON "Role"("storeId");

CREATE INDEX "RolePermission_permissionId_idx" ON "RolePermission"("permissionId");

CREATE UNIQUE INDEX "StoreMembership_userId_key" ON "StoreMembership"("userId");
CREATE INDEX "StoreMembership_storeId_idx" ON "StoreMembership"("storeId");

CREATE INDEX "UserStoreRole_storeId_roleId_idx" ON "UserStoreRole"("storeId", "roleId");

-- Foreign Keys (with composite FKs enforcing cross-store integrity)
ALTER TABLE "Role"
  ADD CONSTRAINT "Role_storeId_fkey"
  FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RolePermission"
  ADD CONSTRAINT "RolePermission_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RolePermission"
  ADD CONSTRAINT "RolePermission_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StoreMembership"
  ADD CONSTRAINT "StoreMembership_storeId_fkey"
  FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StoreMembership"
  ADD CONSTRAINT "StoreMembership_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UserStoreRole"
  ADD CONSTRAINT "UserStoreRole_storeId_userId_fkey"
  FOREIGN KEY ("storeId", "userId") REFERENCES "StoreMembership"("storeId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "UserStoreRole"
  ADD CONSTRAINT "UserStoreRole_storeId_roleId_fkey"
  FOREIGN KEY ("storeId", "roleId") REFERENCES "Role"("storeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. BACKFILL: Seed permissions, default store roles, and migrate existing users

INSERT INTO "Permission" ("id", "code", "name", "module") VALUES
  ('perm_pos_access', 'pos:access', 'Akses Kasir & Buat Pesanan', 'KASIR'),
  ('perm_orders_read', 'orders:read', 'Lihat Riwayat Pesanan', 'PESANAN'),
  ('perm_menu_read', 'menu:read', 'Lihat Katalog Menu, Kategori & Varian', 'MENU'),
  ('perm_menu_toggle_status', 'menu:toggle_status', 'Ubah Status Aktif / Habis Menu', 'MENU'),
  ('perm_menu_manage', 'menu:manage', 'Kelola Menu, Kategori, Varian & Foto', 'MENU'),
  ('perm_settings_printer', 'settings:printer', 'Pengaturan Printer Thermal', 'PENGATURAN'),
  ('perm_settings_charges', 'settings:charges', 'Kelola Biaya Tambahan & Pajak', 'PENGATURAN'),
  ('perm_settings_store', 'settings:store', 'Pengaturan Profil Toko, WhatsApp & Bahasa', 'PENGATURAN'),
  ('perm_members_manage', 'members:manage', 'Kelola Pengguna Toko', 'TIM_PERAN'),
  ('perm_roles_manage', 'roles:manage', 'Kelola Peran & Hak Akses', 'TIM_PERAN')
ON CONFLICT ("code") DO NOTHING;

-- Create default OWNER and CASHIER system roles for every existing store
INSERT INTO "Role" ("id", "storeId", "name", "isSystem", "systemKey", "createdAt", "updatedAt")
SELECT
  s."id" || '_role_owner',
  s."id",
  'Owner',
  true,
  'OWNER',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Store" s
ON CONFLICT ("storeId", "systemKey") DO NOTHING;

INSERT INTO "Role" ("id", "storeId", "name", "isSystem", "systemKey", "createdAt", "updatedAt")
SELECT
  s."id" || '_role_cashier',
  s."id",
  'Cashier',
  true,
  'CASHIER',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Store" s
ON CONFLICT ("storeId", "systemKey") DO NOTHING;

-- Attach all 10 permissions to every store's OWNER role
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."systemKey" = 'OWNER'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Attach default 5 cashier permissions to every store's CASHIER role
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."systemKey" = 'CASHIER'
  AND p."code" IN (
    'pos:access',
    'orders:read',
    'menu:read',
    'menu:toggle_status',
    'settings:printer'
  )
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Backfill StoreMembership for every existing user
INSERT INTO "StoreMembership" ("storeId", "userId", "isActive", "createdAt")
SELECT u."storeId", u."id", true, CURRENT_TIMESTAMP
FROM "User" u
ON CONFLICT ("userId") DO NOTHING;

-- Backfill UserStoreRole mapping previous User.role enum to store system role
INSERT INTO "UserStoreRole" ("storeId", "userId", "roleId")
SELECT
  u."storeId",
  u."id",
  r."id"
FROM "User" u
INNER JOIN "Role" r
  ON r."storeId" = u."storeId"
 AND r."systemKey" = CASE WHEN u."role"::text = 'OWNER' THEN 'OWNER' ELSE 'CASHIER' END
ON CONFLICT ("storeId", "userId", "roleId") DO NOTHING;

-- 3. CONTRACT: Remove legacy single-store User columns and UserRole enum

ALTER TABLE "User" DROP CONSTRAINT "User_storeId_fkey";
DROP INDEX "User_storeId_idx";
ALTER TABLE "User"
  DROP COLUMN "role",
  DROP COLUMN "storeId";
DROP TYPE "UserRole";
