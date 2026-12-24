import { describe, expect, test } from "bun:test";
import { getQuickCashOptions } from "../quick-cash";

describe("getQuickCashOptions", () => {
  test("matches FigCraft example: 117.300 -> [Uang Pas, 120k, 150k, 200k]", () => {
    const opts = getQuickCashOptions(117300);
    expect(opts).toEqual([
      { label: "Uang Pas", amount: 117300, isExact: true },
      { label: "Rp 120.000", amount: 120000, isExact: false },
      { label: "Rp 150.000", amount: 150000, isExact: false },
      { label: "Rp 200.000", amount: 200000, isExact: false },
    ]);
  });

  test("returns strictly distinct ascending suggestions for exact multiples", () => {
    const opts50 = getQuickCashOptions(50000);
    expect(opts50[0]).toEqual({
      label: "Uang Pas",
      amount: 50000,
      isExact: true,
    });
    expect(opts50.map((o) => o.amount)).toEqual([50000, 55000, 60000, 100000]);

    const opts100 = getQuickCashOptions(100000);
    expect(opts100.map((o) => o.amount)).toEqual([
      100000, 105000, 110000, 120000,
    ]);
  });

  test("handles small totals cleanly", () => {
    const opts = getQuickCashOptions(8500);
    expect(opts.map((o) => o.amount)).toEqual([8500, 10000, 20000, 50000]);
  });

  test("deduplicates zero total to single Uang Pas option", () => {
    expect(getQuickCashOptions(0)).toEqual([
      { label: "Uang Pas", amount: 0, isExact: true },
    ]);
  });
});
