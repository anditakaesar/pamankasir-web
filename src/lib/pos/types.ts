export type PosSelectionRule =
  "OPTIONAL_SINGLE" | "REQUIRED_SINGLE" | "MULTIPLE" | "CUSTOM";

export type PosChargePricingType = "PERCENTAGE" | "FIXED" | "OPEN";

export type PosOrderType = "DINE_IN" | "TAKEAWAY";

export interface PosStoreInfo {
  id: string;
  name: string;
  address: string;
  phone: string;
}

export interface PosCategory {
  id: string;
  name: string;
  iconKey: string;
  colorTone: string;
  sortOrder: number;
}

export interface PosVariantOption {
  id: string;
  variantGroupId: string;
  name: string;
  priceDeltaIdr: number;
  sortOrder: number;
}

export interface PosVariantGroup {
  id: string;
  name: string;
  selectionRule: PosSelectionRule;
  minSelect: number;
  maxSelect: number | null;
  sortOrder: number;
  options: PosVariantOption[];
}

export interface PosMenuItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIconKey: string;
  categoryColorTone: string;
  name: string;
  description: string;
  priceIdr: number;
  imageUrl: string | null;
  isActive: boolean;
  variantGroups: PosVariantGroup[];
}

export interface PosCharge {
  id: string;
  name: string;
  pricingType: PosChargePricingType;
  value: number;
  autoApply: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface PosRegisterData {
  store: PosStoreInfo;
  categories: PosCategory[];
  menuItems: PosMenuItem[];
  charges: PosCharge[];
}

export interface SelectedVariantOption {
  optionId: string;
  groupId: string;
  groupName: string;
  name: string;
  priceDeltaIdr: number;
}

export interface CartLine {
  lineKey: string;
  menuItemId: string;
  name: string;
  basePriceIdr: number;
  unitPriceIdr: number;
  categoryName: string;
  categoryIconKey: string;
  categoryColorTone: string;
  imageUrl: string | null;
  selectedOptions: SelectedVariantOption[];
  variantSummary: string;
  itemNote: string;
  qty: number;
}

export interface CartState {
  items: CartLine[];
  orderType: PosOrderType;
  customerName: string;
  orderNote: string;
  discountIdr: number;
  appliedChargeIds: string[];
  openChargeAmounts: Record<string, number>;
}

export interface AppliedChargeLine {
  chargeId: string;
  name: string;
  pricingType: PosChargePricingType;
  rateOrValue: number;
  amountIdr: number;
}

export interface PriceBreakdown {
  itemCount: number;
  subtotalIdr: number;
  discountIdr: number;
  taxableBaseIdr: number;
  appliedCharges: AppliedChargeLine[];
  chargesTotalIdr: number;
  grandTotalIdr: number;
}
