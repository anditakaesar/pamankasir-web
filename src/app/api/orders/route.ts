import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  validateAndBuildOrderLines,
  validateCashPayment,
} from "@/lib/pos/order-builder";
import {
  getOrdersListAndKpis,
  toOrderDetailDto,
} from "@/lib/pos/order-queries";
import {
  createOrderSchema,
  listOrdersQuerySchema,
} from "@/lib/pos/order-schemas";

export async function GET(request: NextRequest) {
  const guard = await requireApiPermission("orders:read");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const sp = request.nextUrl.searchParams;
  const parsed = listOrdersQuerySchema.safeParse({
    datePreset: sp.get("datePreset") || undefined,
    status: sp.get("status") || undefined,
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
    status: parsed.data.status,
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
        error:
          parsedResult.error.issues[0]?.message ??
          "Data pesanan belum lengkap atau tidak valid.",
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

  // 2. Authoritative catalog, variant, weight, charge & drift validation
  const built = await validateAndBuildOrderLines({
    storeId: session.storeId,
    items: input.items,
    discountIdr: input.discountIdr,
    appliedChargeIds: input.appliedChargeIds,
    openChargeAmounts: input.openChargeAmounts,
    expectedGrandTotalIdr: input.expectedGrandTotalIdr,
  });

  if (!built.ok) {
    return NextResponse.json(
      {
        error: built.error,
        ...(built.updatedGrandTotalIdr !== undefined
          ? { updatedGrandTotalIdr: built.updatedGrandTotalIdr }
          : {}),
      },
      { status: built.status },
    );
  }

  const { lines: authoritativeLines, breakdown } = built;

  // 3. Payment validation (only when status === "PAID")
  const isOpenBill = input.status === "OPEN";
  let cashReceivedIdr: number | null = null;
  let changeDueIdr: number | null = null;
  const resolvedPaymentMethod = isOpenBill ? null : (input.paymentMethod ?? null);

  if (!isOpenBill) {
    if (!resolvedPaymentMethod) {
      return NextResponse.json(
        { error: "Metode pembayaran wajib dipilih." },
        { status: 400 },
      );
    }

    const cashCheck = validateCashPayment({
      paymentMethod: resolvedPaymentMethod,
      cashReceivedIdr: input.cashReceivedIdr,
      grandTotalIdr: breakdown.grandTotalIdr,
      breakdown,
    });
    if (!cashCheck.ok) {
      return NextResponse.json(
        { error: cashCheck.error },
        { status: cashCheck.status },
      );
    }
    cashReceivedIdr = cashCheck.cashReceivedIdr;
    changeDueIdr = cashCheck.changeDueIdr;
  }

  // 4. Atomic order creation with sequential per-store #ORD-NNN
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
          paymentMethod: resolvedPaymentMethod,
          cashReceivedIdr,
          changeDueIdr,
          status: isOpenBill ? "OPEN" : "PAID",
          paidAt: isOpenBill ? null : new Date(),
          createdById: session.userId,
          items: {
            create: authoritativeLines.map((line) => ({
              menuItemId: line.menuItemId,
              itemName: line.itemName,
              unitPriceIdr: line.unitPriceIdr,
              pricingMode: line.pricingMode,
              weightUnit: line.weightUnit,
              weightGrams: line.weightGrams,
              selectedOptionIds: line.selectedOptionIds,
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
