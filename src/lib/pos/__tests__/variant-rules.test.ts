import { describe, expect, test } from "bun:test";
import type { PosVariantGroup } from "../types";
import {
  buildCartLineKey,
  formatVariantOptionLabel,
  getDefaultVariantSelection,
  getRuleBadgeLabel,
  toggleVariantOption,
  validateAllVariantGroups,
  validateGroupSelection,
} from "../variant-rules";

const requiredSingleGroup: PosVariantGroup = {
  id: "vg-size",
  name: "Ukuran Gelas",
  selectionRule: "REQUIRED_SINGLE",
  minSelect: 1,
  maxSelect: 1,
  sortOrder: 1,
  options: [
    {
      id: "opt-reg",
      variantGroupId: "vg-size",
      name: "Regular",
      priceDeltaIdr: 0,
      sortOrder: 1,
    },
    {
      id: "opt-lrg",
      variantGroupId: "vg-size",
      name: "Large",
      priceDeltaIdr: 6000,
      sortOrder: 2,
    },
  ],
};

const optionalSingleGroup: PosVariantGroup = {
  id: "vg-milk",
  name: "Pilihan Susu",
  selectionRule: "OPTIONAL_SINGLE",
  minSelect: 0,
  maxSelect: 1,
  sortOrder: 2,
  options: [
    {
      id: "opt-full",
      variantGroupId: "vg-milk",
      name: "Full Cream",
      priceDeltaIdr: 0,
      sortOrder: 1,
    },
    {
      id: "opt-oat",
      variantGroupId: "vg-milk",
      name: "Oat Milk",
      priceDeltaIdr: 8000,
      sortOrder: 2,
    },
  ],
};

const multipleGroup: PosVariantGroup = {
  id: "vg-topping",
  name: "Topping",
  selectionRule: "MULTIPLE",
  minSelect: 0,
  maxSelect: null,
  sortOrder: 3,
  options: [
    {
      id: "opt-shot",
      variantGroupId: "vg-topping",
      name: "Extra Shot",
      priceDeltaIdr: 5000,
      sortOrder: 1,
    },
    {
      id: "opt-syrup",
      variantGroupId: "vg-topping",
      name: "Vanilla Syrup",
      priceDeltaIdr: 4000,
      sortOrder: 2,
    },
  ],
};

const customGroup: PosVariantGroup = {
  id: "vg-syrup",
  name: "Pilihan Rasa",
  selectionRule: "CUSTOM",
  minSelect: 1,
  maxSelect: 2,
  sortOrder: 4,
  options: [
    {
      id: "opt-a",
      variantGroupId: "vg-syrup",
      name: "Caramel",
      priceDeltaIdr: 0,
      sortOrder: 1,
    },
    {
      id: "opt-b",
      variantGroupId: "vg-syrup",
      name: "Hazelnut",
      priceDeltaIdr: 3000,
      sortOrder: 2,
    },
    {
      id: "opt-c",
      variantGroupId: "vg-syrup",
      name: "Pandan",
      priceDeltaIdr: 3000,
      sortOrder: 3,
    },
  ],
};

describe("validateGroupSelection", () => {
  test("REQUIRED_SINGLE requires exactly 1 option", () => {
    expect(validateGroupSelection(requiredSingleGroup, []).valid).toBe(false);
    expect(validateGroupSelection(requiredSingleGroup, ["opt-reg"]).valid).toBe(
      true,
    );
    expect(
      validateGroupSelection(requiredSingleGroup, ["opt-reg", "opt-lrg"]).valid,
    ).toBe(false);
  });

  test("OPTIONAL_SINGLE allows 0 or 1 option", () => {
    expect(validateGroupSelection(optionalSingleGroup, []).valid).toBe(true);
    expect(validateGroupSelection(optionalSingleGroup, ["opt-oat"]).valid).toBe(
      true,
    );
    expect(
      validateGroupSelection(optionalSingleGroup, ["opt-full", "opt-oat"])
        .valid,
    ).toBe(false);
  });

  test("MULTIPLE allows any count including 0", () => {
    expect(validateGroupSelection(multipleGroup, []).valid).toBe(true);
    expect(
      validateGroupSelection(multipleGroup, ["opt-shot", "opt-syrup"]).valid,
    ).toBe(true);
  });

  test("CUSTOM enforces minSelect and maxSelect", () => {
    expect(validateGroupSelection(customGroup, []).valid).toBe(false);
    expect(validateGroupSelection(customGroup, ["opt-a"]).valid).toBe(true);
    expect(validateGroupSelection(customGroup, ["opt-a", "opt-b"]).valid).toBe(
      true,
    );
    expect(
      validateGroupSelection(customGroup, ["opt-a", "opt-b", "opt-c"]).valid,
    ).toBe(false);

    const openMaxCustom = { ...customGroup, minSelect: 2, maxSelect: null };
    expect(validateGroupSelection(openMaxCustom, ["opt-a"]).valid).toBe(false);
    expect(
      validateGroupSelection(openMaxCustom, ["opt-a", "opt-b", "opt-c"]).valid,
    ).toBe(true);
  });

  test("validateAllVariantGroups reports per-group errors", () => {
    const res = validateAllVariantGroups(
      [requiredSingleGroup, optionalSingleGroup, customGroup],
      {
        "vg-size": ["opt-reg"],
        "vg-milk": [],
        "vg-syrup": [],
      },
    );
    expect(res.isValid).toBe(false);
    expect(res.errorsByGroup["vg-syrup"]).toContain("minimal 1");
    expect(res.errorsByGroup["vg-size"]).toBeUndefined();
  });
});

describe("toggleVariantOption", () => {
  test("REQUIRED_SINGLE replaces and never deselects to empty", () => {
    expect(
      toggleVariantOption(requiredSingleGroup, ["opt-reg"], "opt-reg"),
    ).toEqual(["opt-reg"]);
    expect(
      toggleVariantOption(requiredSingleGroup, ["opt-reg"], "opt-lrg"),
    ).toEqual(["opt-lrg"]);
  });

  test("OPTIONAL_SINGLE toggles off when re-selected", () => {
    expect(toggleVariantOption(optionalSingleGroup, [], "opt-oat")).toEqual([
      "opt-oat",
    ]);
    expect(
      toggleVariantOption(optionalSingleGroup, ["opt-oat"], "opt-oat"),
    ).toEqual([]);
    expect(
      toggleVariantOption(optionalSingleGroup, ["opt-full"], "opt-oat"),
    ).toEqual(["opt-oat"]);
  });

  test("MULTIPLE toggles options freely", () => {
    expect(toggleVariantOption(multipleGroup, [], "opt-shot")).toEqual([
      "opt-shot",
    ]);
    expect(
      toggleVariantOption(multipleGroup, ["opt-shot"], "opt-syrup"),
    ).toEqual(["opt-shot", "opt-syrup"]);
    expect(
      toggleVariantOption(multipleGroup, ["opt-shot", "opt-syrup"], "opt-shot"),
    ).toEqual(["opt-syrup"]);
  });

  test("CUSTOM prevents exceeding maxSelect and allows deselecting", () => {
    expect(
      toggleVariantOption(customGroup, ["opt-a", "opt-b"], "opt-c"),
    ).toEqual(["opt-a", "opt-b"]);
    expect(
      toggleVariantOption(customGroup, ["opt-a", "opt-b"], "opt-a"),
    ).toEqual(["opt-b"]);
  });
});

describe("getDefaultVariantSelection", () => {
  test("pre-selects first option only for REQUIRED_SINGLE", () => {
    const defaults = getDefaultVariantSelection([
      requiredSingleGroup,
      optionalSingleGroup,
      multipleGroup,
      customGroup,
    ]);

    expect(defaults).toEqual({
      "vg-size": ["opt-reg"],
      "vg-milk": [],
      "vg-topping": [],
      "vg-syrup": [],
    });
  });
});

describe("formatting and keys", () => {
  test("formatVariantOptionLabel omits (+Rp 0) on free options", () => {
    expect(
      formatVariantOptionLabel({ name: "Regular", priceDeltaIdr: 0 }),
    ).toBe("Regular");
    expect(
      formatVariantOptionLabel({ name: "Oat Milk", priceDeltaIdr: 8000 }),
    ).toBe("Oat Milk (+Rp 8.000)");
  });

  test("buildCartLineKey merges equivalent option sets & normalized notes", () => {
    const k1 = buildCartLineKey(
      "item-1",
      ["opt-b", "opt-a"],
      "  Es   Sedikit ",
    );
    const k2 = buildCartLineKey("item-1", ["opt-a", "opt-b"], "es sedikit");
    const k3 = buildCartLineKey("item-1", ["opt-a", "opt-b"], "panas");
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
  });

  test("getRuleBadgeLabel returns expected Indonesian labels", () => {
    expect(getRuleBadgeLabel(requiredSingleGroup)).toBe("Wajib • Pilih 1");
    expect(getRuleBadgeLabel(optionalSingleGroup)).toBe("Opsional • Pilih 1");
    expect(getRuleBadgeLabel(multipleGroup)).toBe("Pilih Banyak");
    expect(getRuleBadgeLabel(customGroup)).toBe("Min 1 • Maks 2");
  });
});
