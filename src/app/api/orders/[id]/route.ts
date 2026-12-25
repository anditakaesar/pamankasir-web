import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { validateAndBuildOrderLines } from "@/lib/pos/order-builder";
import { getOrderById, toOrderDetailDto } from "@/lib/pos/order-queries";
import { updateOpenOrderSchema } from "@/lib/pos/order-schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireApiPermission(["orders:read", "pos:access"]);
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;
  const { id } = await context.params;

  const order = await getOrderById(session.storeId, id);
  if (!order) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 },
    );
  }

  return NextResponse.json(order, { status: 200 });
}

export async function PATCH(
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
    select: { id: true, status: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 },
    );
  }

  if (existing.status !== "OPEN") {
    return NextResponse.json(
      { error: "Hanya tagihan berstatus Belum Lunas yang dapat diubah." },
      { status: 409 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data tagihan tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateOpenOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Data perubahan tagihan tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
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

  const updated = await prisma.$transaction(async (tx) => {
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
        customerName: input.customerName,
        note: input.note,
        subtotalIdr: breakdown.subtotalIdr,
        discountIdr: breakdown.discountIdr,
        chargesTotalIdr: breakdown.chargesTotalIdr,
        grandTotalIdr: breakdown.grandTotalIdr,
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

  if (!updated) {
    return NextResponse.json(
      { error: "Status tagihan sudah berubah. Silakan muat ulang." },
      { status: 409 },
    );
  }

  return NextResponse.json(toOrderDetailDto(updated), { status: 200 });
}
