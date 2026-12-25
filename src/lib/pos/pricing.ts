import type {
  AppliedChargeLine,
  PosCharge,
  PosPricingMode,
  PosWeightUnit,
  PriceBreakdown,
  SelectedVariantOption,
} from "./types";
import { getWeightUnitGrams } from "./weight";

export const MAX_INT4 = 2_147_483_647;

export function isValidInt4Money(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_INT4;
}

export function findOrderMoneyOverflow(input: {
  lines: ReadonlyArray<{ unitPriceIdr: number; lineTotalIdr: number }>;
  breakdown: Pick<
    PriceBreakdown,
    | "subtotalIdr"
    | "discountIdr"
    | "chargesTotalIdr"
    | "grandTotalIdr"
    | "appliedCharges"
  >;
  cashReceivedIdr?: number | null;
  changeDueIdr?: number | null;
}): string | null {
  for (const line of input.lines) {
    if (!isValidInt4Money(line.unitPriceIdr)) {
      return "Harga satuan item melebihi batas maksimum sistem.";
    }
    if (!isValidInt4Money(line.lineTotalIdr)) {
      return "Total harga baris pesanan melebihi batas maksimum sistem.";
    }
  }

  if (!isValidInt4Money(input.breakdown.subtotalIdr)) {
    return "Subtotal pesanan melebihi batas maksimum sistem.";
  }
  if (!isValidInt4Money(input.breakdown.discountIdr)) {
    return "Diskon pesanan melebihi batas maksimum sistem.";
  }
  for (const chg of input.breakdown.appliedCharges) {
    if (
      !isValidInt4Money(chg.amountIdr) ||
      !isValidInt4Money(chg.rateOrValue)
    ) {
      return `Nominal biaya tambahan "${chg.name}" melebihi batas maksimum sistem.`;
    }
  }
  if (!isValidInt4Money(input.breakdown.chargesTotalIdr)) {
    return "Total biaya tambahan melebihi batas maksimum sistem.";
  }
  if (!isValidInt4Money(input.breakdown.grandTotalIdr)) {
    return "Total tagihan melebihi batas maksimum sistem.";
  }

  if (
    input.cashReceivedIdr !== null &&
    input.cashReceivedIdr !== undefined &&
    !isValidInt4Money(input.cashReceivedIdr)
  ) {
    return "Nominal uang tunai diterima melebihi batas maksimum sistem.";
  }
  if (
    input.changeDueIdr !== null &&
    input.changeDueIdr !== undefined &&
    !isValidInt4Money(input.changeDueIdr)
  ) {
    return "Nominal kembalian melebihi batas maksimum sistem.";
  }

  return null;
}

export function calculateVariantDeltaSum(
  selectedOptions: Pick<SelectedVariantOption, "priceDeltaIdr">[],
): number {
  return selectedOptions.reduce(
    (sum, option) => sum + Math.round(option.priceDeltaIdr),
    0,
  );
}

export function calculateLineUnitPrice(
  basePriceIdr: number,
  selectedOptions: Pick<SelectedVariantOption, "priceDeltaIdr">[],
): number {
  const deltaSum = calculateVariantDeltaSum(selectedOptions);
  return Math.max(0, Math.round(basePriceIdr) + deltaSum);
}

export interface CalculateLineTotalInput {
  pricingMode?: PosPricingMode;
  basePriceIdr: number;
  selectedOptions: Pick<SelectedVariantOption, "priceDeltaIdr">[];
  qty: number;
  weightUnit?: PosWeightUnit | null;
  weightGrams?: number | null;
}

/**
 * Computes the exact integer-IDR line total.
 * - `UNIT`: `(basePriceIdr + variantDeltaSum) * qty`
 * - `WEIGHT`: `Math.round((basePriceIdr * weightGrams) / unitGrams) + variantDeltaSum` (flat variant delta per line)
 */
export function calculateLineTotal({
  pricingMode = "UNIT",
  basePriceIdr,
  selectedOptions,
  qty,
  weightUnit,
  weightGrams,
}: CalculateLineTotalInput): number {
  if (pricingMode === "WEIGHT") {
    if (
      !weightUnit ||
      typeof weightGrams !== "number" ||
      !Number.isFinite(weightGrams) ||
      weightGrams <= 0
    ) {
      return 0;
    }
    const unitGrams = getWeightUnitGrams(weightUnit);
    const weightBaseIdr = Math.round(
      (Math.round(basePriceIdr) * Math.round(weightGrams)) / unitGrams,
    );
    const deltaSum = calculateVariantDeltaSum(selectedOptions);
    return Math.max(0, weightBaseIdr + deltaSum);
  }

  const unitPriceIdr = calculateLineUnitPrice(basePriceIdr, selectedOptions);
  return Math.max(0, unitPriceIdr * Math.max(0, Math.round(qty)));
}

export interface OrderBreakdownLineInput {
  unitPriceIdr: number;
  qty: number;
  lineTotalIdr?: number;
}

export interface CalculateOrderBreakdownInput {
  items: OrderBreakdownLineInput[];
  discountIdr: number;
  charges: PosCharge[];
  appliedChargeIds: string[];
  openChargeAmounts: Record<string, number>;
}

export function calculateOrderBreakdown({
  items,
  discountIdr,
  charges,
  appliedChargeIds,
  openChargeAmounts,
}: CalculateOrderBreakdownInput): PriceBreakdown {
  if (items.length === 0) {
    return {
      itemCount: 0,
      subtotalIdr: 0,
      discountIdr: 0,
      taxableBaseIdr: 0,
      appliedCharges: [],
      chargesTotalIdr: 0,
      grandTotalIdr: 0,
    };
  }

  const itemCount = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotalIdr = items.reduce(
    (sum, item) =>
      sum +
      (typeof item.lineTotalIdr === "number"
        ? Math.round(item.lineTotalIdr)
        : Math.round(item.unitPriceIdr) * item.qty),
    0,
  );
  const safeDiscount = Number.isFinite(discountIdr)
    ? Math.round(discountIdr)
    : 0;
  const clampedDiscountIdr = Math.min(Math.max(0, safeDiscount), subtotalIdr);
  const taxableBaseIdr = subtotalIdr - clampedDiscountIdr;

  const activeSet = new Set(appliedChargeIds);
  const appliedCharges: AppliedChargeLine[] = [];

  for (const charge of charges) {
    if (!charge.isActive || !activeSet.has(charge.id)) continue;

    let amountIdr = 0;
    let rateOrValue = Math.round(charge.value);

    if (charge.pricingType === "PERCENTAGE") {
      const clampedRate = Math.min(
        100,
        Math.max(0, Number.isFinite(charge.value) ? charge.value : 0),
      );
      rateOrValue = Math.round(clampedRate);
      amountIdr = Math.round((taxableBaseIdr * clampedRate) / 100);
    } else if (charge.pricingType === "FIXED") {
      amountIdr = Math.max(0, Math.round(charge.value));
    } else if (charge.pricingType === "OPEN") {
      const rawOpen = openChargeAmounts[charge.id] ?? 0;
      const safeOpen = Number.isFinite(rawOpen) ? Math.round(rawOpen) : 0;
      amountIdr = Math.max(0, safeOpen);
      rateOrValue = amountIdr;
      if (amountIdr <= 0) continue;
    }

    appliedCharges.push({
      chargeId: charge.id,
      name: charge.name,
      pricingType: charge.pricingType,
      rateOrValue,
      amountIdr,
    });
  }

  const chargesTotalIdr = appliedCharges.reduce(
    (sum, charge) => sum + charge.amountIdr,
    0,
  );
  const grandTotalIdr = taxableBaseIdr + chargesTotalIdr;

  return {
    itemCount,
    subtotalIdr,
    discountIdr: clampedDiscountIdr,
    taxableBaseIdr,
    appliedCharges,
    chargesTotalIdr,
    grandTotalIdr,
  };
}

export function formatChargeChipLabel(
  charge: PosCharge,
  isApplied: boolean,
  openAmount: number,
): string {
  if (charge.pricingType === "PERCENTAGE") {
    return `${charge.name.replace(/^Pajak\s*\(([^)]+)\)$/i, "$1").replace(/^Biaya\s+/i, "")} ${charge.value}%`;
  }
  if (charge.pricingType === "FIXED") {
    return charge.name.replace(/^Biaya\s+/i, "");
  }
  if (isApplied && openAmount > 0) {
    return `${charge.name}`;
  }
  return `+ ${charge.name}`;
}

export function formatChargeRowLabel(charge: AppliedChargeLine): string {
  if (charge.pricingType === "PERCENTAGE") {
    return `${charge.name} (${charge.rateOrValue}%)`;
  }
  return charge.name;
}
