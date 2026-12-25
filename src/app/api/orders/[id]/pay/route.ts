import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  validateAndBuildOrderLines,
  validateCashPayment,
} from "@/lib/pos/order-builder";
import { toOrderDetailDto } from "@/lib/pos/order-queries";
import { payOpenOrderSchema } from "@/lib/pos/order-schemas";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission("pos:access");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;
  const { id } = await context.params;

  const existing = await prisma.order.findFirst({
    where: { id, storeId: session.storeId },
    include: {
      items: { orderBy: { id: "asc" } },
      charges: { orderBy: { id: "asc" } },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 },
    );
  }

  if (existing.status !== "OPEN") {
    return NextResponse.json(
      {
        error:
          existing.status === "PAID"
            ? "Tagihan ini sudah dibayar."
            : "Tagihan ini sudah dibatalkan.",
      },
      { status: 409 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data pembayaran tidak valid." },
      { status: 400 },
    );
  }

  const parsed = payOpenOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Data pembayaran belum lengkap atau tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  // If the cashier edited the open bill in /kasir and proceeded directly to checkout,
  // validate & apply the updated lines atomically during settlement.
  if (input.items && input.orderType) {
    const built = await validateAndBuildOrderLines({
      storeId: session.storeId,
      items: input.items,
      discountIdr: input.discountIdr ?? 0,
      appliedChargeIds: input.appliedChargeIds ?? [],
      openChargeAmounts: input.openChargeAmounts ?? {},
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

    const cashCheck = validateCashPayment({
      paymentMethod: input.paymentMethod,
      cashReceivedIdr: input.cashReceivedIdr,
      grandTotalIdr: built.breakdown.grandTotalIdr,
      breakdown: built.breakdown,
    });
    if (!cashCheck.ok) {
      return NextResponse.json(
        { error: cashCheck.error },
        { status: cashCheck.status },
      );
    }

    const settled = await prisma.$transaction(async (tx) => {
      const fresh = await tx.order.findFirst({
        where: { id, storeId: session.storeId },
        select: { status: true },
      });
      if (!fresh || fresh.status !== "OPEN") {
        return null;
      }

      await tx.orderItem.deleteMany({ where: { orderId: id } });
      await tx.orderCharge.deleteMany({ where: { orderId: id } });

      return tx.order.update({
        where: { id },
        data: {
          orderType: input.orderType,
          customerName: input.customerName ?? existing.customerName,
          note: input.note ?? existing.note,
          subtotalIdr: built.breakdown.subtotalIdr,
          discountIdr: built.breakdown.discountIdr,
          chargesTotalIdr: built.breakdown.chargesTotalIdr,
          grandTotalIdr: built.breakdown.grandTotalIdr,
          paymentMethod: input.paymentMethod,
          cashReceivedIdr: cashCheck.cashReceivedIdr,
          changeDueIdr: cashCheck.changeDueIdr,
          status: "PAID",
          paidAt: new Date(),
          items: {
            create: built.lines.map((line) => ({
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
            create: built.breakdown.appliedCharges.map((chg) => ({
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

    if (!settled) {
      return NextResponse.json(
        { error: "Tagihan sudah tidak berstatus Belum Lunas." },
        { status: 409 },
      );
    }

    return NextResponse.json(toOrderDetailDto(settled), { status: 200 });
  }

  // Otherwise, settle the existing saved OPEN order as-is
  if (existing.grandTotalIdr !== input.expectedGrandTotalIdr) {
    return NextResponse.json(
      {
        error: "Total tagihan telah berubah. Silakan muat ulang tagihan.",
        updatedGrandTotalIdr: existing.grandTotalIdr,
      },
      { status: 409 },
    );
  }

  const cashCheck = validateCashPayment({
    paymentMethod: input.paymentMethod,
    cashReceivedIdr: input.cashReceivedIdr,
    grandTotalIdr: existing.grandTotalIdr,
  });
  if (!cashCheck.ok) {
    return NextResponse.json(
      { error: cashCheck.error },
      { status: cashCheck.status },
    );
  }

  const settled = await prisma.$transaction(async (tx) => {
    const fresh = await tx.order.findFirst({
      where: { id, storeId: session.storeId },
      select: { status: true },
    });
    if (!fresh || fresh.status !== "OPEN") {
      return null;
    }

    return tx.order.update({
      where: { id },
      data: {
        paymentMethod: input.paymentMethod,
        cashReceivedIdr: cashCheck.cashReceivedIdr,
        changeDueIdr: cashCheck.changeDueIdr,
        status: "PAID",
        paidAt: new Date(),
      },
      include: {
        items: { orderBy: { id: "asc" } },
        charges: { orderBy: { id: "asc" } },
      },
    });
  });

  if (!settled) {
    return NextResponse.json(
      { error: "Tagihan sudah tidak berstatus Belum Lunas." },
      { status: 409 },
    );
  }

  return NextResponse.json(toOrderDetailDto(settled), { status: 200 });
}
