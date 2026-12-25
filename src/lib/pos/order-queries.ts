import type { Order, OrderCharge, OrderItem, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type {
  OrderDatePreset,
  OrderDetailDto,
  OrdersKpiDto,
  OrdersListResponse,
  PosOrderType,
  PosPaymentMethod,
} from "./types";
import { getWibDateRange } from "./wib-date";

export type OrderWithRelations = Order & {
  items: OrderItem[];
  charges: OrderCharge[];
};

export function toOrderDetailDto(order: OrderWithRelations): OrderDetailDto {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    orderType: order.orderType,
    customerName: order.customerName,
    note: order.note,
    subtotalIdr: order.subtotalIdr,
    discountIdr: order.discountIdr,
    chargesTotalIdr: order.chargesTotalIdr,
    grandTotalIdr: order.grandTotalIdr,
    paymentMethod: order.paymentMethod,
    cashReceivedIdr: order.cashReceivedIdr,
    changeDueIdr: order.changeDueIdr,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      menuItemId: item.menuItemId,
      itemName: item.itemName,
      unitPriceIdr: item.unitPriceIdr,
      pricingMode: item.pricingMode,
      weightUnit: item.weightUnit,
      weightGrams: item.weightGrams,
      variantSummary: item.variantSummary,
      itemNote: item.itemNote,
      qty: item.qty,
      lineTotalIdr: item.lineTotalIdr,
    })),
    charges: order.charges.map((chg) => ({
      id: chg.id,
      chargeId: chg.chargeId,
      chargeName: chg.chargeName,
      pricingType: chg.pricingType,
      rateOrValue: chg.rateOrValue,
      amountIdr: chg.amountIdr,
    })),
  };
}

export interface GetOrdersListAndKpisParams {
  storeId: string;
  datePreset: OrderDatePreset;
  search?: string;
  orderType?: "ALL" | PosOrderType;
  paymentMethod?: "ALL" | PosPaymentMethod;
  cursor?: string;
  take?: number;
}

export async function getOrdersListAndKpis({
  storeId,
  datePreset,
  search = "",
  orderType = "ALL",
  paymentMethod = "ALL",
  cursor,
  take = 20,
}: GetOrdersListAndKpisParams): Promise<OrdersListResponse> {
  const { startUtc, endUtc } = getWibDateRange(datePreset);
  const dateFilter = { gte: startUtc, lt: endUtc };

  // KPIs stay anchored to the selected WIB date range across all PAID orders.
  const kpiWhere: Prisma.OrderWhereInput = {
    storeId,
    status: "PAID",
    createdAt: dateFilter,
  };

  const listWhere: Prisma.OrderWhereInput = {
    storeId,
    createdAt: dateFilter,
  };

  if (orderType !== "ALL") {
    listWhere.orderType = orderType;
  }

  if (paymentMethod !== "ALL") {
    listWhere.paymentMethod = paymentMethod;
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    listWhere.OR = [
      { orderNumber: { contains: trimmedSearch, mode: "insensitive" } },
      { customerName: { contains: trimmedSearch, mode: "insensitive" } },
    ];
  }

  const safeTake = Math.min(Math.max(1, take), 50);

  const validCursor = cursor
    ? await prisma.order.findFirst({
        where: { id: cursor, storeId },
        select: { id: true },
      })
    : null;

  const [kpiAgg, rawOrders] = await Promise.all([
    prisma.order.aggregate({
      where: kpiWhere,
      _sum: { grandTotalIdr: true },
      _count: { _all: true },
    }),
    prisma.order.findMany({
      where: listWhere,
      include: {
        items: { orderBy: { id: "asc" } },
        charges: { orderBy: { id: "asc" } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: safeTake + 1,
      ...(validCursor ? { cursor: { id: validCursor.id }, skip: 1 } : {}),
    }),
  ]);

  const completedCount = kpiAgg._count._all;
  const totalSalesIdr = kpiAgg._sum.grandTotalIdr ?? 0;
  const kpi: OrdersKpiDto = {
    totalSalesIdr,
    completedCount,
    averageOrderIdr:
      completedCount > 0 ? Math.round(totalSalesIdr / completedCount) : 0,
  };

  const hasMore = rawOrders.length > safeTake;
  const slice = hasMore ? rawOrders.slice(0, safeTake) : rawOrders;
  const nextCursor = hasMore ? (slice[slice.length - 1]?.id ?? null) : null;

  return {
    kpi,
    orders: slice.map(toOrderDetailDto),
    nextCursor,
  };
}
