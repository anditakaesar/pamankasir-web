-- AlterTable: allow NULL paymentMethod for OPEN bills and add settlement/void audit fields
ALTER TABLE "Order"
  ALTER COLUMN "paymentMethod" DROP NOT NULL,
  ADD COLUMN "paidAt" TIMESTAMP(3),
  ADD COLUMN "voidReason" TEXT,
  ADD COLUMN "voidedAt" TIMESTAMP(3),
  ADD COLUMN "voidedById" TEXT;

-- Backfill paidAt for existing PAID orders
UPDATE "Order"
SET "paidAt" = "createdAt"
WHERE "status" = 'PAID' AND "paidAt" IS NULL;

-- CreateIndex
CREATE INDEX "Order_storeId_status_createdAt_idx" ON "Order"("storeId", "status", "createdAt");
CREATE INDEX "Order_voidedById_idx" ON "Order"("voidedById");

-- AddForeignKey
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_voidedById_fkey"
  FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable: persist selected variant option IDs for lossless Open Bill editing
ALTER TABLE "OrderItem"
  ADD COLUMN "selectedOptionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Seed canonical orders:void permission and attach to existing OWNER system roles
INSERT INTO "Permission" ("id", "code", "name", "module")
VALUES ('perm_orders_void', 'orders:void', 'Batalkan / Void Pesanan Lunas', 'PESANAN')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."code" = 'orders:void'
WHERE r."systemKey" = 'OWNER'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
