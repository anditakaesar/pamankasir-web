export type PosSelectionRule =
  "OPTIONAL_SINGLE" | "REQUIRED_SINGLE" | "MULTIPLE" | "CUSTOM";

export type PosChargePricingType = "PERCENTAGE" | "FIXED" | "OPEN";

export type PosOrderType = "DINE_IN" | "TAKEAWAY";

export type WhatsappChannel = "WA_WEB" | "CLIPBOARD";

export type AppLanguage = "ID" | "EN";

export type AppTheme =
  | "TEAL"
  | "ESPRESSO"
  | "MATCHA"
  | "TERRACOTTA"
  | "MIDNIGHT"
  | "OBSIDIAN";

export type PrintMode = "BROWSER_58MM" | "WEB_BLUETOOTH" | "WEB_USB";

export type PosPricingMode = "UNIT" | "WEIGHT";

export type PosWeightUnit = "KG" | "ONS_100G" | "GRAM";

export interface PosStoreInfo {
  id: string;
  name: string;
  address: string;
  phone: string;
  whatsappChannel?: WhatsappChannel;
  whatsappTemplate?: string;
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
  pricingMode: PosPricingMode;
  weightUnit: PosWeightUnit | null;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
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
  pricingMode: PosPricingMode;
  weightUnit: PosWeightUnit | null;
  weightGrams: number | null;
  lineTotalIdr: number;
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
  editingOrderId?: string | null;
  editingOrderNumber?: string | null;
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

export type PosPaymentMethod = "CASH" | "QRIS" | "CARD";

export type PosOrderStatus = "OPEN" | "PAID" | "VOID";

export type OrderStatusFilter = "ALL" | PosOrderStatus;

export type OrderDatePreset = "today" | "yesterday" | "last7days";

export interface OrderItemDto {
  id: string;
  menuItemId: string | null;
  itemName: string;
  unitPriceIdr: number;
  pricingMode: PosPricingMode;
  weightUnit: PosWeightUnit | null;
  weightGrams: number | null;
  selectedOptionIds: string[];
  variantSummary: string;
  itemNote: string;
  qty: number;
  lineTotalIdr: number;
}

export interface OrderChargeDto {
  id: string;
  chargeId: string | null;
  chargeName: string;
  pricingType: PosChargePricingType;
  rateOrValue: number;
  amountIdr: number;
}

export interface OrderDetailDto {
  id: string;
  orderNumber: string;
  orderType: PosOrderType;
  customerName: string;
  note: string;
  subtotalIdr: number;
  discountIdr: number;
  chargesTotalIdr: number;
  grandTotalIdr: number;
  paymentMethod: PosPaymentMethod | null;
  cashReceivedIdr: number | null;
  changeDueIdr: number | null;
  status: PosOrderStatus;
  paidAt: string | null;
  voidReason: string | null;
  voidedAt: string | null;
  createdAt: string;
  items: OrderItemDto[];
  charges: OrderChargeDto[];
}

export interface OrdersKpiDto {
  totalSalesIdr: number;
  completedCount: number;
  averageOrderIdr: number;
  openCount: number;
}

export interface OrdersListResponse {
  kpi: OrdersKpiDto;
  orders: OrderDetailDto[];
  nextCursor: string | null;
}
