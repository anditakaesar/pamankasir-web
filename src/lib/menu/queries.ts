import { prisma } from "@/lib/db";
import {
  CATEGORY_ICON_KEYS,
  CATEGORY_TONE_KEYS,
  type CategoryIconKey,
  type CategoryToneKey,
} from "@/lib/pos/category-tone";
import type { PosPricingMode, PosWeightUnit } from "@/lib/pos/types";
import type {
  CategoriesAdminData,
  CategoryAdminDto,
  MenuCatalogAdminData,
  MenuItemAdminDto,
  VariantGroupAdminDto,
  VariantsAdminData,
} from "./types";

function normalizeIconKey(value: string): CategoryIconKey {
  const lower = value.toLowerCase();
  return (CATEGORY_ICON_KEYS as readonly string[]).includes(lower)
    ? (lower as CategoryIconKey)
    : "utensils";
}

function normalizeColorTone(value: string): CategoryToneKey {
  const lower = value.toLowerCase();
  return (CATEGORY_TONE_KEYS as readonly string[]).includes(lower)
    ? (lower as CategoryToneKey)
    : "neutral";
}

export const MENU_ITEM_ADMIN_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      iconKey: true,
      colorTone: true,
    },
  },
  variantGroups: {
    orderBy: { sortOrder: "asc" as const },
    select: {
      variantGroupId: true,
    },
  },
  _count: {
    select: {
      orderItems: true,
    },
  },
};

export const CATEGORY_ADMIN_INCLUDE = {
  menuItems: {
    orderBy: [{ sortOrder: "asc" as const }, { name: "asc" as const }],
    select: {
      id: true,
      name: true,
      priceIdr: true,
      pricingMode: true,
      weightUnit: true,
      isActive: true,
    },
  },
};

export const VARIANT_GROUP_ADMIN_INCLUDE = {
  options: {
    orderBy: [{ sortOrder: "asc" as const }, { name: "asc" as const }],
    select: {
      id: true,
      name: true,
      priceDeltaIdr: true,
      sortOrder: true,
    },
  },
  menuItems: {
    orderBy: { menuItem: { name: "asc" as const } },
    select: {
      menuItem: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
};

export function toMenuItemAdminDto(row: {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceIdr: number;
  pricingMode: PosPricingMode;
  weightUnit: PosWeightUnit | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  updatedAt: Date;
  category: {
    name: string;
    iconKey: string;
    colorTone: string;
  };
  variantGroups: Array<{ variantGroupId: string }>;
  _count: { orderItems: number };
}): MenuItemAdminDto {
  const variantGroupIds = row.variantGroups.map((link) => link.variantGroupId);
  return {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    categoryIconKey: row.category.iconKey,
    categoryColorTone: row.category.colorTone,
    name: row.name,
    description: row.description,
    priceIdr: row.priceIdr,
    pricingMode: row.pricingMode,
    weightUnit: row.weightUnit,
    imageUrl: row.imageUrl,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    variantGroupIds,
    variantGroupCount: variantGroupIds.length,
    orderItemCount: row._count.orderItems,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toCategoryAdminDto(row: {
  id: string;
  name: string;
  iconKey: string;
  colorTone: string;
  sortOrder: number;
  menuItems: Array<{
    id: string;
    name: string;
    priceIdr: number;
    pricingMode: PosPricingMode;
    weightUnit: PosWeightUnit | null;
    isActive: boolean;
  }>;
}): CategoryAdminDto {
  return {
    id: row.id,
    name: row.name,
    iconKey: normalizeIconKey(row.iconKey),
    colorTone: normalizeColorTone(row.colorTone),
    sortOrder: row.sortOrder,
    menuItemCount: row.menuItems.length,
    menuItems: row.menuItems,
  };
}

export function toVariantGroupAdminDto(row: {
  id: string;
  name: string;
  selectionRule: "OPTIONAL_SINGLE" | "REQUIRED_SINGLE" | "MULTIPLE" | "CUSTOM";
  minSelect: number;
  maxSelect: number | null;
  sortOrder: number;
  options: Array<{
    id: string;
    name: string;
    priceDeltaIdr: number;
    sortOrder: number;
  }>;
  menuItems: Array<{
    menuItem: {
      id: string;
      name: string;
    };
  }>;
}): VariantGroupAdminDto {
  const linkedMenuItems = row.menuItems.map((link) => link.menuItem);
  return {
    id: row.id,
    name: row.name,
    selectionRule: row.selectionRule,
    minSelect: row.minSelect,
    maxSelect: row.maxSelect,
    sortOrder: row.sortOrder,
    menuItemCount: linkedMenuItems.length,
    linkedMenuItems,
    options: row.options,
  };
}

export async function getMenuCatalogAdminData(
  storeId: string,
): Promise<MenuCatalogAdminData> {
  const [store, rawItems, rawCategories, rawVariantGroups] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: { name: true },
    }),
    prisma.menuItem.findMany({
      where: { storeId },
      orderBy: [
        { category: { sortOrder: "asc" } },
        { sortOrder: "asc" },
        { name: "asc" },
      ],
      include: MENU_ITEM_ADMIN_INCLUDE,
    }),
    prisma.category.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        iconKey: true,
        colorTone: true,
        sortOrder: true,
      },
    }),
    prisma.variantGroup.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        selectionRule: true,
        minSelect: true,
        maxSelect: true,
        _count: {
          select: { options: true },
        },
      },
    }),
  ]);

  return {
    storeName: store?.name ?? "Paman Kasir",
    items: rawItems.map(toMenuItemAdminDto),
    categories: rawCategories,
    variantGroups: rawVariantGroups.map((vg) => ({
      id: vg.id,
      name: vg.name,
      selectionRule: vg.selectionRule,
      minSelect: vg.minSelect,
      maxSelect: vg.maxSelect,
      optionCount: vg._count.options,
    })),
  };
}

export async function getCategoriesAdminData(
  storeId: string,
): Promise<CategoriesAdminData> {
  const [store, rawCategories] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: { name: true },
    }),
    prisma.category.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: CATEGORY_ADMIN_INCLUDE,
    }),
  ]);

  return {
    storeName: store?.name ?? "Paman Kasir",
    categories: rawCategories.map(toCategoryAdminDto),
  };
}

export async function getVariantsAdminData(
  storeId: string,
): Promise<VariantsAdminData> {
  const [store, rawGroups] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: { name: true },
    }),
    prisma.variantGroup.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: VARIANT_GROUP_ADMIN_INCLUDE,
    }),
  ]);

  return {
    storeName: store?.name ?? "Paman Kasir",
    variantGroups: rawGroups.map(toVariantGroupAdminDto),
  };
}
