import { describe, expect, test } from "bun:test";
import { calculateLineUnitPrice, calculateOrderBreakdown } from "../pricing";
import type { PosCharge } from "../types";

const charges: PosCharge[] = [
  {
    id: "pb1",
    name: "Pajak (PB1)",
    pricingType: "PERCENTAGE",
    value: 10,
    autoApply: true,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "service",
    name: "Biaya Layanan",
    pricingType: "PERCENTAGE",
    value: 5,
    autoApply: true,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "packaging",
    name: "Biaya Kemasan",
    pricingType: "FIXED",
    value: 2000,
    autoApply: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: "delivery",
    name: "Ongkir",
    pricingType: "OPEN",
    value: 0,
    autoApply: false,
    isActive: true,
    sortOrder: 4,
  },
];

describe("calculateLineUnitPrice", () => {
  test("sums base price and selected option deltas", () => {
    expect(
      calculateLineUnitPrice(28000, [
        { priceDeltaIdr: 6000 },
        { priceDeltaIdr: 8000 },
      ]),
    ).toBe(42000);
    expect(calculateLineUnitPrice(25000, [])).toBe(25000);
  });
});

describe("calculateOrderBreakdown", () => {
  test("matches FigCraft baseline: 2x35.000 + 1x32.000 -> 117.300", () => {
    const result = calculateOrderBreakdown({
      items: [
        { unitPriceIdr: 35000, qty: 2 },
        { unitPriceIdr: 32000, qty: 1 },
      ],
      discountIdr: 0,
      charges,
      appliedChargeIds: ["pb1", "service"],
      openChargeAmounts: {},
    });

    expect(result.itemCount).toBe(3);
    expect(result.subtotalIdr).toBe(102000);
    expect(result.discountIdr).toBe(0);
    expect(result.taxableBaseIdr).toBe(102000);
    expect(result.appliedCharges.map((c) => c.amountIdr)).toEqual([
      10200, 5100,
    ]);
    expect(result.chargesTotalIdr).toBe(15300);
    expect(result.grandTotalIdr).toBe(117300);
  });

  test("clamps discount between 0 and subtotal and computes percentage after discount", () => {
    const highDiscount = calculateOrderBreakdown({
      items: [{ unitPriceIdr: 30000, qty: 1 }],
      discountIdr: 99999,
      charges,
      appliedChargeIds: ["pb1", "service"],
      openChargeAmounts: {},
    });
    expect(highDiscount.discountIdr).toBe(30000);
    expect(highDiscount.taxableBaseIdr).toBe(0);
    expect(highDiscount.grandTotalIdr).toBe(0);

    const negDiscount = calculateOrderBreakdown({
      items: [{ unitPriceIdr: 33333, qty: 1 }],
      discountIdr: -5000,
      charges,
      appliedChargeIds: ["pb1"],
      openChargeAmounts: {},
    });
    expect(negDiscount.discountIdr).toBe(0);
    expect(negDiscount.appliedCharges[0].amountIdr).toBe(3333);
    expect(negDiscount.grandTotalIdr).toBe(36666);
  });

  test("handles FIXED charge and positive-only OPEN charge (Ongkir)", () => {
    const zeroOpen = calculateOrderBreakdown({
      items: [{ unitPriceIdr: 25000, qty: 1 }],
      discountIdr: 0,
      charges,
      appliedChargeIds: ["packaging", "delivery"],
      openChargeAmounts: { delivery: 0 },
    });
    expect(zeroOpen.appliedCharges.map((c) => c.chargeId)).toEqual([
      "packaging",
    ]);
    expect(zeroOpen.grandTotalIdr).toBe(27000);

    const withOpen = calculateOrderBreakdown({
      items: [{ unitPriceIdr: 25000, qty: 1 }],
      discountIdr: 0,
      charges,
      appliedChargeIds: ["packaging", "delivery"],
      openChargeAmounts: { delivery: 15000 },
    });
    expect(withOpen.appliedCharges.map((c) => c.chargeId)).toEqual([
      "packaging",
      "delivery",
    ]);
    expect(withOpen.chargesTotalIdr).toBe(17000);
    expect(withOpen.grandTotalIdr).toBe(42000);
  });

  test("returns all zeros for empty cart even if fixed charges are selected", () => {
    const result = calculateOrderBreakdown({
      items: [],
      discountIdr: 5000,
      charges,
      appliedChargeIds: ["pb1", "packaging", "delivery"],
      openChargeAmounts: { delivery: 10000 },
    });

    expect(result).toEqual({
      itemCount: 0,
      subtotalIdr: 0,
      discountIdr: 0,
      taxableBaseIdr: 0,
      appliedCharges: [],
      chargesTotalIdr: 0,
      grandTotalIdr: 0,
    });
  });
});
