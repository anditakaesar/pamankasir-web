import { prisma } from "@/lib/db";
import type { OrderLineInput } from "@/lib/pos/order-schemas";
import {
  calculateLineTotal,
  calculateLineUnitPrice,
  calculateOrderBreakdown,
  findOrderMoneyOverflow,
  isValidInt4Money,
} from "@/lib/pos/pricing";
import { getPosCharges } from "@/lib/pos/queries";
import type {
  PosPaymentMethod,
  PosPricingMode,
  PosVariantGroup,
  PosWeightUnit,
  PriceBreakdown,
} from "@/lib/pos/types";
import {
  buildVariantSummary,
  collectSelectedOptions,
  normalizeItemNote,
  validateGroupSelection,
} from "@/lib/pos/variant-rules";

export interface AuthoritativeOrderLine {
  menuItemId: string;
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

export type OrderBuildResult =
  | {
      ok: true;
      lines: AuthoritativeOrderLine[];
      breakdown: PriceBreakdown;
    }
  | {
      ok: false;
      status: number;
      error: string;
      updatedGrandTotalIdr?: number;
    };

export async function validateAndBuildOrderLines(input: {
  storeId: string;
  items: OrderLineInput[];
  discountIdr: number;
  appliedChargeIds: string[];
  openChargeAmounts: Record<string, number>;
  expectedGrandTotalIdr: number;
}): Promise<OrderBuildResult> {
  const uniqueMenuItemIds = [
    ...new Set(input.items.map((item) => item.menuItemId)),
  ];

  const [menuItems, activeCharges] = await Promise.all([
    prisma.menuItem.findMany({
      where: {
        storeId: input.storeId,
        id: { in: uniqueMenuItemIds },
      },
      include: {
        variantGroups: {
          orderBy: { sortOrder: "asc" },
          include: {
            variantGroup: {
              include: {
                options: {
                  orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
                },
              },
            },
          },
        },
      },
    }),
    getPosCharges(input.storeId),
  ]);

  const menuItemMap = new Map(menuItems.map((item) => [item.id, item]));
  const activeChargeMap = new Map(activeCharges.map((chg) => [chg.id, chg]));

  for (const line of input.items) {
    const dbItem = menuItemMap.get(line.menuItemId);
    if (!dbItem || !dbItem.isActive) {
      return {
        ok: false,
        status: 409,
        error:
          "Sebagian menu sudah tidak tersedia atau dinonaktifkan. Periksa kembali pesanan.",
      };
    }
  }

  const uniqueAppliedChargeIds = [...new Set(input.appliedChargeIds)];
  for (const chargeId of uniqueAppliedChargeIds) {
    if (!activeChargeMap.has(chargeId)) {
      return {
        ok: false,
        status: 409,
        error:
          "Biaya tambahan telah berubah atau dinonaktifkan. Periksa kembali pesanan.",
      };
    }
  }

  const authoritativeLines: AuthoritativeOrderLine[] = [];

  for (const line of input.items) {
    const dbItem = menuItemMap.get(line.menuItemId)!;
    const groups: PosVariantGroup[] = dbItem.variantGroups.map((link) => ({
      id: link.variantGroup.id,
      name: link.variantGroup.name,
      selectionRule: link.variantGroup.selectionRule,
      minSelect: link.variantGroup.minSelect,
      maxSelect: link.variantGroup.maxSelect,
      sortOrder: link.sortOrder,
      options: link.variantGroup.options.map((opt) => ({
        id: opt.id,
        variantGroupId: opt.variantGroupId,
        name: opt.name,
        priceDeltaIdr: opt.priceDeltaIdr,
        sortOrder: opt.sortOrder,
      })),
    }));

    const optionToGroupId = new Map<string, string>();
    for (const group of groups) {
      for (const opt of group.options) {
        optionToGroupId.set(opt.id, group.id);
      }
    }

    const dedupedOptionIds = [...new Set(line.selectedOptionIds)];
    const selectionsByGroup: Record<string, string[]> = {};

    for (const optId of dedupedOptionIds) {
      const groupId = optionToGroupId.get(optId);
      if (!groupId) {
        return {
          ok: false,
          status: 409,
          error: `Pilihan varian pada "${dbItem.name}" sudah berubah. Silakan periksa kembali pesanan.`,
        };
      }
      if (!selectionsByGroup[groupId]) {
        selectionsByGroup[groupId] = [];
      }
      selectionsByGroup[groupId].push(optId);
    }

    for (const group of groups) {
      const validation = validateGroupSelection(
        group,
        selectionsByGroup[group.id] ?? [],
      );
      if (!validation.valid) {
        return {
          ok: false,
          status: 400,
          error: `${dbItem.name} — ${validation.error ?? "varian belum lengkap."}`,
        };
      }
    }

    const selectedOptions = collectSelectedOptions(groups, selectionsByGroup);
    const isWeightItem = dbItem.pricingMode === "WEIGHT";

    let unitPriceIdr: number;
    let lineTotalIdr: number;
    let resolvedQty: number;
    let resolvedWeightUnit: PosWeightUnit | null = null;
    let resolvedWeightGrams: number | null = null;

    if (isWeightItem) {
      if (!dbItem.weightUnit) {
        return {
          ok: false,
          status: 409,
          error: `Konfigurasi satuan berat untuk "${dbItem.name}" tidak valid.`,
        };
      }
      if (typeof line.weightGrams !== "number") {
        return {
          ok: false,
          status: 400,
          error: `Berat untuk "${dbItem.name}" wajib diisi.`,
        };
      }
      if (line.qty !== 1) {
        return {
          ok: false,
          status: 400,
          error: `Jumlah baris untuk item timbangan "${dbItem.name}" harus 1.`,
        };
      }

      resolvedWeightUnit = dbItem.weightUnit;
      resolvedWeightGrams = line.weightGrams;
      resolvedQty = 1;
      unitPriceIdr = Math.max(0, Math.round(dbItem.priceIdr));
      lineTotalIdr = calculateLineTotal({
        pricingMode: "WEIGHT",
        basePriceIdr: dbItem.priceIdr,
        selectedOptions,
        qty: 1,
        weightUnit: resolvedWeightUnit,
        weightGrams: resolvedWeightGrams,
      });
    } else {
      if (line.weightGrams !== undefined && line.weightGrams !== null) {
        return {
          ok: false,
          status: 400,
          error: `Item "${dbItem.name}" tidak menggunakan harga berbasis berat.`,
        };
      }
      resolvedQty = line.qty;
      unitPriceIdr = calculateLineUnitPrice(dbItem.priceIdr, selectedOptions);
      lineTotalIdr = unitPriceIdr * resolvedQty;
    }

    if (!isValidInt4Money(unitPriceIdr) || !isValidInt4Money(lineTotalIdr)) {
      return {
        ok: false,
        status: 400,
        error: `Total harga untuk "${dbItem.name}" melebihi batas maksimum sistem.`,
      };
    }

    const variantSummary = buildVariantSummary(selectedOptions);
    const itemNote = normalizeItemNote(line.itemNote);

    authoritativeLines.push({
      menuItemId: dbItem.id,
      itemName: dbItem.name,
      unitPriceIdr,
      pricingMode: dbItem.pricingMode,
      weightUnit: resolvedWeightUnit,
      weightGrams: resolvedWeightGrams,
      selectedOptionIds: selectedOptions.map((opt) => opt.optionId),
      variantSummary,
      itemNote,
      qty: resolvedQty,
      lineTotalIdr,
    });
  }

  const breakdown = calculateOrderBreakdown({
    items: authoritativeLines,
    discountIdr: input.discountIdr,
    charges: activeCharges,
    appliedChargeIds: uniqueAppliedChargeIds,
    openChargeAmounts: input.openChargeAmounts,
  });

  const breakdownOverflowError = findOrderMoneyOverflow({
    lines: authoritativeLines,
    breakdown,
  });
  if (breakdownOverflowError) {
    return { ok: false, status: 400, error: breakdownOverflowError };
  }

  if (breakdown.grandTotalIdr !== input.expectedGrandTotalIdr) {
    return {
      ok: false,
      status: 409,
      error:
        "Harga atau biaya tambahan telah diperbarui. Periksa ulang total pesanan.",
      updatedGrandTotalIdr: breakdown.grandTotalIdr,
    };
  }

  return {
    ok: true,
    lines: authoritativeLines,
    breakdown,
  };
}

export type CashValidationResult =
  | {
      ok: true;
      cashReceivedIdr: number | null;
      changeDueIdr: number | null;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export function validateCashPayment(input: {
  paymentMethod: PosPaymentMethod;
  cashReceivedIdr?: number | null;
  grandTotalIdr: number;
  breakdown?: PriceBreakdown;
}): CashValidationResult {
  if (input.paymentMethod !== "CASH") {
    return { ok: true, cashReceivedIdr: null, changeDueIdr: null };
  }

  if (
    typeof input.cashReceivedIdr !== "number" ||
    input.cashReceivedIdr < input.grandTotalIdr
  ) {
    return {
      ok: false,
      status: 400,
      error: "Uang tunai yang diterima kurang dari total tagihan.",
    };
  }

  const cashReceivedIdr = input.cashReceivedIdr;
  const changeDueIdr = cashReceivedIdr - input.grandTotalIdr;

  if (
    !isValidInt4Money(cashReceivedIdr) ||
    !isValidInt4Money(changeDueIdr)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Nominal pembayaran tunai melebihi batas maksimum sistem.",
    };
  }

  return { ok: true, cashReceivedIdr, changeDueIdr };
}
