import type {
  AppliedChargeLine,
  CartLine,
  PosCharge,
  PriceBreakdown,
  SelectedVariantOption,
} from "./types";

export function calculateLineUnitPrice(
  basePriceIdr: number,
  selectedOptions: Pick<SelectedVariantOption, "priceDeltaIdr">[],
): number {
  const deltaSum = selectedOptions.reduce(
    (sum, option) => sum + Math.round(option.priceDeltaIdr),
    0,
  );
  return Math.max(0, Math.round(basePriceIdr) + deltaSum);
}

export interface CalculateOrderBreakdownInput {
  items: Pick<CartLine, "unitPriceIdr" | "qty">[];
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
    (sum, item) => sum + Math.round(item.unitPriceIdr) * item.qty,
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
      amountIdr = Math.round((taxableBaseIdr * charge.value) / 100);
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
