-- CreateEnum
CREATE TYPE "PricingMode" AS ENUM ('UNIT', 'WEIGHT');

-- CreateEnum
CREATE TYPE "WeightUnit" AS ENUM ('KG', 'ONS_100G', 'GRAM');

-- AlterTable
ALTER TABLE "MenuItem"
ADD COLUMN "pricingMode" "PricingMode" NOT NULL DEFAULT 'UNIT',
ADD COLUMN "weightUnit" "WeightUnit";

-- AlterTable
ALTER TABLE "OrderItem"
ADD COLUMN "pricingMode" "PricingMode" NOT NULL DEFAULT 'UNIT',
ADD COLUMN "weightUnit" "WeightUnit",
ADD COLUMN "weightGrams" INTEGER;
