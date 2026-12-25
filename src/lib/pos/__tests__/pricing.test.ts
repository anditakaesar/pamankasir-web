import { describe, expect, test } from "bun:test";
import { createOrderSchema, MAX_OPEN_CHARGE_ENTRIES } from "../order-schemas";
import {
  calculateLineTotal,
  calculateLineUnitPrice,
  calculateOrderBreakdown,
  findOrderMoneyOverflow,
  isValidInt4Money,
  MAX_INT4,
} from "../pricing";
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

  test("clamps out-of-range PERCENTAGE charge rate to 0..100", () => {
    const result = calculateOrderBreakdown({
      items: [{ unitPriceIdr: 10000, qty: 1 }],
      discountIdr: 0,
      charges: [
        {
          id: "over",
          name: "Over",
          pricingType: "PERCENTAGE",
          value: 250,
          autoApply: true,
          isActive: true,
          sortOrder: 1,
        },
        {
          id: "under",
          name: "Under",
          pricingType: "PERCENTAGE",
          value: -20,
          autoApply: true,
          isActive: true,
          sortOrder: 2,
        },
      ],
      appliedChargeIds: ["over", "under"],
      openChargeAmounts: {},
    });
    expect(result.appliedCharges.map((c) => c.amountIdr)).toEqual([10000, 0]);
    expect(result.grandTotalIdr).toBe(20000);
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

  test("calculates weighted line totals with Math.round and flat variant deltas", () => {
    // 0.75 kg * Rp 45.000/kg = Rp 33.750
    expect(
      calculateLineTotal({
        pricingMode: "WEIGHT",
        basePriceIdr: 45_000,
        weightUnit: "KG",
        weightGrams: 750,
        selectedOptions: [],
        qty: 1,
      }),
    ).toBe(33_750);

    // 0.75 kg * Rp 45.000/kg + flat Rp 3.000 box = Rp 36.750
    expect(
      calculateLineTotal({
        pricingMode: "WEIGHT",
        basePriceIdr: 45_000,
        weightUnit: "KG",
        weightGrams: 750,
        selectedOptions: [{ priceDeltaIdr: 3_000 }],
        qty: 1,
      }),
    ).toBe(36_750);

    // Fractional IDR rounding: 33.333/kg * 500g = 16.666,5 -> 16.667
    expect(
      calculateLineTotal({
        pricingMode: "WEIGHT",
        basePriceIdr: 33_333,
        weightUnit: "KG",
        weightGrams: 500,
        selectedOptions: [],
        qty: 1,
      }),
    ).toBe(16_667);

    // Per 100g (ons): 250g * Rp 8.000/100g = Rp 20.000
    expect(
      calculateLineTotal({
        pricingMode: "WEIGHT",
        basePriceIdr: 8_000,
        weightUnit: "ONS_100G",
        weightGrams: 250,
        selectedOptions: [],
        qty: 1,
      }),
    ).toBe(20_000);

    // Per g: 120g * Rp 250/g = Rp 30.000
    expect(
      calculateLineTotal({
        pricingMode: "WEIGHT",
        basePriceIdr: 250,
        weightUnit: "GRAM",
        weightGrams: 120,
        selectedOptions: [],
        qty: 1,
      }),
    ).toBe(30_000);

    // Mixed UNIT + WEIGHT order breakdown
    const breakdown = calculateOrderBreakdown({
      items: [
        { unitPriceIdr: 25_000, qty: 2, lineTotalIdr: 50_000 },
        { unitPriceIdr: 45_000, qty: 1, lineTotalIdr: 36_750 },
      ],
      discountIdr: 6_750,
      charges,
      appliedChargeIds: ["pb1"],
      openChargeAmounts: {},
    });

    expect(breakdown.itemCount).toBe(3);
    expect(breakdown.subtotalIdr).toBe(86_750);
    expect(breakdown.taxableBaseIdr).toBe(80_000);
    expect(breakdown.chargesTotalIdr).toBe(8_000);
    expect(breakdown.grandTotalIdr).toBe(88_000);
  });
});

describe("INT4 money bounds & createOrderSchema", () => {
  test("isValidInt4Money accepts 0..MAX_INT4 integers and rejects overflow", () => {
    expect(isValidInt4Money(0)).toBe(true);
    expect(isValidInt4Money(MAX_INT4)).toBe(true);
    expect(isValidInt4Money(MAX_INT4 + 1)).toBe(false);
    expect(isValidInt4Money(-1)).toBe(false);
    expect(isValidInt4Money(Number.NaN)).toBe(false);
    expect(isValidInt4Money(100.5)).toBe(false);
  });

  test("findOrderMoneyOverflow detects line and grand total overflow", () => {
    const lineOverflow = findOrderMoneyOverflow({
      lines: [{ unitPriceIdr: 100_000_000, lineTotalIdr: 99_900_000_000 }],
      breakdown: {
        subtotalIdr: 99_900_000_000,
        discountIdr: 0,
        chargesTotalIdr: 0,
        grandTotalIdr: 99_900_000_000,
        appliedCharges: [],
      },
    });
    expect(lineOverflow).not.toBeNull();

    const valid = findOrderMoneyOverflow({
      lines: [{ unitPriceIdr: 25_000, lineTotalIdr: 50_000 }],
      breakdown: {
        subtotalIdr: 50_000,
        discountIdr: 50_000,
        chargesTotalIdr: 0,
        grandTotalIdr: 0,
        appliedCharges: [],
      },
      cashReceivedIdr: 0,
      changeDueIdr: 0,
    });
    expect(valid).toBeNull();
  });

  test("createOrderSchema enforces MAX_INT4 and openChargeAmounts key cap", () => {
    const base = {
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      orderType: "DINE_IN" as const,
      discountIdr: 0,
      paymentMethod: "CASH" as const,
      cashReceivedIdr: 0,
      expectedGrandTotalIdr: 0,
      items: [{ menuItemId: "item-1", selectedOptionIds: [], qty: 1 }],
      appliedChargeIds: [],
      openChargeAmounts: {},
    };

    expect(createOrderSchema.safeParse(base).success).toBe(true);
    expect(
      createOrderSchema.safeParse({ ...base, discountIdr: MAX_INT4 + 1 })
        .success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        ...base,
        items: [
          {
            menuItemId: "item-weight",
            selectedOptionIds: [],
            qty: 1,
            weightGrams: 750,
          },
        ],
      }).success,
    ).toBe(true);
    expect(
      createOrderSchema.safeParse({
        ...base,
        items: [
          {
            menuItemId: "item-weight",
            selectedOptionIds: [],
            qty: 1,
            weightGrams: 0,
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        ...base,
        items: [
          {
            menuItemId: "item-weight",
            selectedOptionIds: [],
            qty: 1,
            weightGrams: 1_000_001,
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        ...base,
        cashReceivedIdr: MAX_INT4 + 1,
      }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        ...base,
        expectedGrandTotalIdr: MAX_INT4 + 1,
      }).success,
    ).toBe(false);

    const tooManyKeys = Object.fromEntries(
      Array.from({ length: MAX_OPEN_CHARGE_ENTRIES + 1 }, (_, i) => [
        `chg-${i}`,
        1000,
      ]),
    );
    expect(
      createOrderSchema.safeParse({ ...base, openChargeAmounts: tooManyKeys })
        .success,
    ).toBe(false);
  });
});
