-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing menu items with 1-based sortOrder per store & category (preserving alphabetical order)
WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (PARTITION BY "storeId", "categoryId" ORDER BY "name" ASC, "id" ASC) AS rn
  FROM "MenuItem"
)
UPDATE "MenuItem" m
SET "sortOrder" = ranked.rn
FROM ranked
WHERE m."id" = ranked."id";

-- DropIndex
DROP INDEX "MenuItem_storeId_categoryId_idx";

-- CreateIndex
CREATE INDEX "MenuItem_storeId_categoryId_sortOrder_idx" ON "MenuItem"("storeId", "categoryId", "sortOrder");
