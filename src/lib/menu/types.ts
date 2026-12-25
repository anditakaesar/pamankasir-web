import type { CategoryIconKey, CategoryToneKey } from "@/lib/pos/category-tone";
import type {
  PosPricingMode,
  PosSelectionRule,
  PosWeightUnit,
} from "@/lib/pos/types";

export interface MenuCategoryRefDto {
  id: string;
  name: string;
  iconKey: string;
  colorTone: string;
  sortOrder: number;
}

export interface MenuVariantGroupRefDto {
  id: string;
  name: string;
  selectionRule: PosSelectionRule;
  minSelect: number;
  maxSelect: number | null;
  optionCount: number;
}

export interface MenuItemAdminDto {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIconKey: string;
  categoryColorTone: string;
  name: string;
  description: string;
  priceIdr: number;
  pricingMode: PosPricingMode;
  weightUnit: PosWeightUnit | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  variantGroupIds: string[];
  variantGroupCount: number;
  orderItemCount: number;
  updatedAt: string;
}

export interface MenuCatalogAdminData {
  storeName: string;
  items: MenuItemAdminDto[];
  categories: MenuCategoryRefDto[];
  variantGroups: MenuVariantGroupRefDto[];
}

export interface CategoryLinkedMenuDto {
  id: string;
  name: string;
  priceIdr: number;
  pricingMode: PosPricingMode;
  weightUnit: PosWeightUnit | null;
  isActive: boolean;
}

export interface CategoryAdminDto {
  id: string;
  name: string;
  iconKey: CategoryIconKey;
  colorTone: CategoryToneKey;
  sortOrder: number;
  menuItemCount: number;
  menuItems: CategoryLinkedMenuDto[];
}

export interface CategoriesAdminData {
  storeName: string;
  categories: CategoryAdminDto[];
}

export interface VariantOptionAdminDto {
  id: string;
  name: string;
  priceDeltaIdr: number;
  sortOrder: number;
}

export interface VariantLinkedMenuDto {
  id: string;
  name: string;
}

export interface VariantGroupAdminDto {
  id: string;
  name: string;
  selectionRule: PosSelectionRule;
  minSelect: number;
  maxSelect: number | null;
  sortOrder: number;
  menuItemCount: number;
  linkedMenuItems: VariantLinkedMenuDto[];
  options: VariantOptionAdminDto[];
}

export interface VariantsAdminData {
  storeName: string;
  variantGroups: VariantGroupAdminDto[];
}
