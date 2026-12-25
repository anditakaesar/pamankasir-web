import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  getOrdersListAndKpis,
  toOrderDetailDto,
} from "@/lib/pos/order-queries";
import {
  createOrderSchema,
  listOrdersQuerySchema,
} from "@/lib/pos/order-schemas";
import {
  calculateLineUnitPrice,
  calculateOrderBreakdown,
  findOrderMoneyOverflow,
  isValidInt4Money,
} from "@/lib/pos/pricing";
import { getPosCharges } from "@/lib/pos/queries";
import type { PosVariantGroup } from "@/lib/pos/types";
import {
  buildVariantSummary,
  collectSelectedOptions,
  normalizeItemNote,
  validateGroupSelection,
} from "@/lib/pos/variant-rules";
import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const guard = await requireApiPermission("orders:read");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const sp = request.nextUrl.searchParams;
  const parsed = listOrdersQuerySchema.safeParse({
    datePreset: sp.get("datePreset") || undefined,
    search: sp.get("search") || undefined,
    orderType: sp.get("orderType") || undefined,
    paymentMethod: sp.get("paymentMethod") || undefined,
    cursor: sp.get("cursor") || undefined,
    take: sp.get("take") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter filter pesanan tidak valid." },
      { status: 400 },
    );
  }

  const data = await getOrdersListAndKpis({
    storeId: session.storeId,
    datePreset: parsed.data.datePreset,
    search: parsed.data.search,
    orderType: parsed.data.orderType,
    paymentMethod: parsed.data.paymentMethod,
    cursor: parsed.data.cursor,
    take: parsed.data.take,
  });

  return NextResponse.json(data, { status: 200 });
}

export async function POST(request: NextRequest) {
  const guard = await requireApiPermission("pos:access");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data pesanan tidak valid." },
      { status: 400 },
    );
  }

  const parsedResult = createOrderSchema.safeParse(body);
  if (!parsedResult.success) {
    return NextResponse.json(
      {
        error: "Data pesanan belum lengkap atau tidak valid.",
        issues: parsedResult.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsedResult.data;

  // 1. Idempotency replay check before live catalog checks
  const existingOrder = await prisma.order.findUnique({
    where: {
      storeId_idempotencyKey: {
        storeId: session.storeId,
        idempotencyKey: input.idempotencyKey,
      },
    },
    include: {
      items: { orderBy: { id: "asc" } },
      charges: { orderBy: { id: "asc" } },
    },
  });

  if (existingOrder) {
    return NextResponse.json(toOrderDetailDto(existingOrder), { status: 200 });
  }

  // 2. Load authoritative catalog & charges scoped to storeId
  const uniqueMenuItemIds = [
    ...new Set(input.items.map((item) => item.menuItemId)),
  ];

  const [menuItems, activeCharges] = await Promise.all([
    prisma.menuItem.findMany({
      where: {
        storeId: session.storeId,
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
    getPosCharges(session.storeId),
  ]);

  const menuItemMap = new Map(menuItems.map((item) => [item.id, item]));
  const activeChargeMap = new Map(activeCharges.map((chg) => [chg.id, chg]));

  // Verify every referenced menu item exists and is still active
  for (const line of input.items) {
    const dbItem = menuItemMap.get(line.menuItemId);
    if (!dbItem || !dbItem.isActive) {
      return NextResponse.json(
        {
          error:
            "Sebagian menu sudah tidak tersedia atau dinonaktifkan. Periksa kembali pesanan.",
        },
        { status: 409 },
      );
    }
  }

  // Verify every applied charge is still active in this store
  const uniqueAppliedChargeIds = [...new Set(input.appliedChargeIds)];
  for (const chargeId of uniqueAppliedChargeIds) {
    if (!activeChargeMap.has(chargeId)) {
      return NextResponse.json(
        {
          error:
            "Biaya tambahan telah berubah atau dinonaktifkan. Periksa kembali pesanan.",
        },
        { status: 409 },
      );
    }
  }

  // 3. Validate variant selections & compute authoritative line snapshots
  const authoritativeLines: Array<{
    menuItemId: string;
    itemName: string;
    unitPriceIdr: number;
    variantSummary: string;
    itemNote: string;
    qty: number;
    lineTotalIdr: number;
  }> = [];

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
        return NextResponse.json(
          {
            error: `Pilihan varian pada "${dbItem.name}" sudah berubah. Silakan periksa kembali pesanan.`,
          },
          { status: 409 },
        );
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
        return NextResponse.json(
          {
            error: `${dbItem.name} — ${validation.error ?? "varian belum lengkap."}`,
          },
          { status: 400 },
        );
      }
    }

    const selectedOptions = collectSelectedOptions(groups, selectionsByGroup);
    const unitPriceIdr = calculateLineUnitPrice(
      dbItem.priceIdr,
      selectedOptions,
    );
    const lineTotalIdr = unitPriceIdr * line.qty;
    if (!isValidInt4Money(unitPriceIdr) || !isValidInt4Money(lineTotalIdr)) {
      return NextResponse.json(
        {
          error: `Total harga untuk "${dbItem.name}" melebihi batas maksimum sistem.`,
        },
        { status: 400 },
      );
    }
    const variantSummary = buildVariantSummary(selectedOptions);
    const itemNote = normalizeItemNote(line.itemNote);

    authoritativeLines.push({
      menuItemId: dbItem.id,
      itemName: dbItem.name,
      unitPriceIdr,
      variantSummary,
      itemNote,
      qty: line.qty,
      lineTotalIdr,
    });
  }

  // 4. Authoritative breakdown calculation + price-drift guard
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
    return NextResponse.json(
      { error: breakdownOverflowError },
      { status: 400 },
    );
  }

  if (breakdown.grandTotalIdr !== input.expectedGrandTotalIdr) {
    return NextResponse.json(
      {
        error:
          "Harga atau biaya tambahan telah diperbarui. Periksa ulang total pesanan.",
        updatedGrandTotalIdr: breakdown.grandTotalIdr,
      },
      { status: 409 },
    );
  }

  // 5. Payment validation
  let cashReceivedIdr: number | null = null;
  let changeDueIdr: number | null = null;

  if (input.paymentMethod === "CASH") {
    if (
      typeof input.cashReceivedIdr !== "number" ||
      input.cashReceivedIdr < breakdown.grandTotalIdr
    ) {
      return NextResponse.json(
        { error: "Uang tunai yang diterima kurang dari total tagihan." },
        { status: 400 },
      );
    }
    cashReceivedIdr = input.cashReceivedIdr;
    changeDueIdr = input.cashReceivedIdr - breakdown.grandTotalIdr;

    const paymentOverflowError = findOrderMoneyOverflow({
      lines: [],
      breakdown,
      cashReceivedIdr,
      changeDueIdr,
    });
    if (paymentOverflowError) {
      return NextResponse.json(
        { error: paymentOverflowError },
        { status: 400 },
      );
    }
  }

  // 6. Atomic order creation with sequential per-store #ORD-NNN
  try {
    const created = await prisma.$transaction(async (tx) => {
      const updatedStore = await tx.store.update({
        where: { id: session.storeId },
        data: { lastOrderSeq: { increment: 1 } },
        select: { lastOrderSeq: true },
      });

      const orderNumber = `#ORD-${String(updatedStore.lastOrderSeq).padStart(3, "0")}`;

      return tx.order.create({
        data: {
          storeId: session.storeId,
          orderNumber,
          idempotencyKey: input.idempotencyKey,
          orderType: input.orderType,
          customerName: input.customerName,
          note: input.note,
          subtotalIdr: breakdown.subtotalIdr,
          discountIdr: breakdown.discountIdr,
          chargesTotalIdr: breakdown.chargesTotalIdr,
          grandTotalIdr: breakdown.grandTotalIdr,
          paymentMethod: input.paymentMethod,
          cashReceivedIdr,
          changeDueIdr,
          status: "PAID",
          createdById: session.userId,
          items: {
            create: authoritativeLines.map((line) => ({
              menuItemId: line.menuItemId,
              itemName: line.itemName,
              unitPriceIdr: line.unitPriceIdr,
              variantSummary: line.variantSummary,
              itemNote: line.itemNote,
              qty: line.qty,
              lineTotalIdr: line.lineTotalIdr,
            })),
          },
          charges: {
            create: breakdown.appliedCharges.map((chg) => ({
              chargeId: chg.chargeId,
              chargeName: chg.name,
              pricingType: chg.pricingType,
              rateOrValue: chg.rateOrValue,
              amountIdr: chg.amountIdr,
            })),
          },
        },
        include: {
          items: { orderBy: { id: "asc" } },
          charges: { orderBy: { id: "asc" } },
        },
      });
    });

    return NextResponse.json(toOrderDetailDto(created), { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const replay = await prisma.order.findUnique({
        where: {
          storeId_idempotencyKey: {
            storeId: session.storeId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: {
          items: { orderBy: { id: "asc" } },
          charges: { orderBy: { id: "asc" } },
        },
      });
      if (replay) {
        return NextResponse.json(toOrderDetailDto(replay), { status: 200 });
      }
      return NextResponse.json(
        {
          error:
            "Terjadi konflik nomor pesanan. Silakan coba kirim ulang transaksi.",
        },
        { status: 409 },
      );
    }
    throw error;
  }
}
