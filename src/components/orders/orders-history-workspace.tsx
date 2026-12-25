"use client";

import {
  Calendar,
  Check,
  ChevronRight,
  Loader2,
  ReceiptText,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OrderDetailPane } from "@/components/orders/order-detail-pane";
import { ReceiptPreviewModal } from "@/components/pos/receipt-preview-modal";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Modal } from "@/components/ui/modal";
import { SearchInput } from "@/components/ui/search-input";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr, formatIdrCompact } from "@/lib/format";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/messages-id";
import {
  getOrderTypeLabel,
  getPaymentMethodLabel,
  type ReceiptFormatInput,
} from "@/lib/pos/receipt-formatter";
import type {
  OrderDatePreset,
  OrderDetailDto,
  OrdersKpiDto,
  OrdersListResponse,
  OrderStatusFilter,
  PosOrderType,
  PosPaymentMethod,
  PosStoreInfo,
} from "@/lib/pos/types";
import { formatWibTime } from "@/lib/pos/wib-date";

const DATE_PRESETS: Array<{
  value: OrderDatePreset;
  labelKey: TranslationKey;
}> = [
  { value: "today", labelKey: "orders.presetToday" },
  { value: "yesterday", labelKey: "orders.presetYesterday" },
  { value: "last7days", labelKey: "orders.presetLast7Days" },
];

const ORDER_TYPE_FILTERS: Array<{
  value: "ALL" | PosOrderType;
  labelKey: TranslationKey;
}> = [
  { value: "ALL", labelKey: "common.all" },
  { value: "DINE_IN", labelKey: "common.dineIn" },
  { value: "TAKEAWAY", labelKey: "common.takeaway" },
];

const PAYMENT_METHOD_FILTERS: Array<{
  value: "ALL" | PosPaymentMethod;
  labelKey: TranslationKey;
}> = [
  { value: "ALL", labelKey: "common.all" },
  { value: "CASH", labelKey: "common.cash" },
  { value: "QRIS", labelKey: "common.qris" },
  { value: "CARD", labelKey: "common.card" },
];

const STATUS_FILTERS: Array<{
  value: OrderStatusFilter;
  labelKey: TranslationKey;
}> = [
  { value: "ALL", labelKey: "common.all" },
  { value: "OPEN", labelKey: "orders.statusOpen" },
  { value: "PAID", labelKey: "common.paid" },
  { value: "VOID", labelKey: "orders.statusVoid" },
];

export interface OrdersHistoryWorkspaceProps {
  store: PosStoreInfo;
  initialData: OrdersListResponse;
  canAccessPos: boolean;
  canVoidPaid: boolean;
}

export function OrdersHistoryWorkspace({
  store,
  initialData,
  canAccessPos,
  canVoidPaid,
}: OrdersHistoryWorkspaceProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isMobile = useIsMobile();

  const [datePreset, setDatePreset] = useState<OrderDatePreset>("today");
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [orderTypeFilter, setOrderTypeFilter] = useState<"ALL" | PosOrderType>(
    "ALL",
  );
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    "ALL" | PosPaymentMethod
  >("ALL");

  const [kpi, setKpi] = useState<OrdersKpiDto>(initialData.kpi);
  const [orders, setOrders] = useState<OrderDetailDto[]>(initialData.orders);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialData.nextCursor,
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialData.orders[0]?.id ?? null,
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [reprintOrder, setReprintOrder] = useState<OrderDetailDto | null>(null);
  const [voidTarget, setVoidTarget] = useState<OrderDetailDto | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [isVoiding, setIsVoiding] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const hasMountedRef = useRef(false);
  const requestSeqRef = useRef(0);
  const loadMoreAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      loadMoreAbortRef.current?.abort();
    };
  }, []);

  // Auto-close portrait/mobile detail drawer when rotating back to landscape (lg+)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileDetailOpen(false);
      }
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  // Debounce search input by 250ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchOrders = useCallback(
    async (
      params: {
        datePreset: OrderDatePreset;
        status: OrderStatusFilter;
        search: string;
        orderType: "ALL" | PosOrderType;
        paymentMethod: "ALL" | PosPaymentMethod;
        cursor?: string;
      },
      append: boolean,
      signal?: AbortSignal,
    ) => {
      const seq = (requestSeqRef.current += 1);
      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }

      const qs = new URLSearchParams();
      qs.set("datePreset", params.datePreset);
      if (params.status !== "ALL") qs.set("status", params.status);
      if (params.search) qs.set("search", params.search);
      if (params.orderType !== "ALL") qs.set("orderType", params.orderType);
      if (params.paymentMethod !== "ALL") {
        qs.set("paymentMethod", params.paymentMethod);
      }
      if (params.cursor) qs.set("cursor", params.cursor);

      try {
        const res = await fetch(`/api/orders?${qs.toString()}`, { signal });
        if (!res.ok) {
          throw new Error("Gagal memuat riwayat pesanan.");
        }
        const data = (await res.json()) as OrdersListResponse;
        if (seq !== requestSeqRef.current) return;

        setKpi(data.kpi);
        setNextCursor(data.nextCursor);

        if (append) {
          setOrders((prev) => {
            const seen = new Set(prev.map((o) => o.id));
            return [...prev, ...data.orders.filter((o) => !seen.has(o.id))];
          });
        } else {
          setOrders(data.orders);
          setSelectedOrderId((prevId) =>
            prevId && data.orders.some((o) => o.id === prevId)
              ? prevId
              : (data.orders[0]?.id ?? null),
          );
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (seq !== requestSeqRef.current) return;
        showToast(t("orders.loadError"), "error");
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [showToast, t],
  );

  // Refetch when filters/date/debounced search change (skip initial SSR mount)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const controller = new AbortController();
    loadMoreAbortRef.current?.abort();
    loadMoreAbortRef.current = null;
    void fetchOrders(
      {
        datePreset,
        status: statusFilter,
        search: debouncedSearch,
        orderType: orderTypeFilter,
        paymentMethod: paymentMethodFilter,
      },
      false,
      controller.signal,
    );

    return () => controller.abort();
  }, [
    datePreset,
    statusFilter,
    debouncedSearch,
    orderTypeFilter,
    paymentMethodFilter,
    fetchOrders,
  ]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const currentPresetLabel = t(
    DATE_PRESETS.find((p) => p.value === datePreset)?.labelKey ??
      "orders.presetToday",
  );

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    searchInput.trim() !== "" ||
    orderTypeFilter !== "ALL" ||
    paymentMethodFilter !== "ALL";

  const handleResetFilters = () => {
    setStatusFilter("ALL");
    setSearchInput("");
    setDebouncedSearch("");
    setOrderTypeFilter("ALL");
    setPaymentMethodFilter("ALL");
  };

  const handleLoadMore = () => {
    if (!nextCursor || isLoadingMore) return;
    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreAbortRef.current = controller;
    void fetchOrders(
      {
        datePreset,
        status: statusFilter,
        search: debouncedSearch,
        orderType: orderTypeFilter,
        paymentMethod: paymentMethodFilter,
        cursor: nextCursor,
      },
      true,
      controller.signal,
    );
  };

  const handleRequestVoid = (order: OrderDetailDto) => {
    setVoidTarget(order);
    setVoidReason("");
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget || isVoiding) return;
    const isPaid = voidTarget.status === "PAID";
    const trimmedReason = voidReason.trim();
    if (isPaid && trimmedReason.length < 3) {
      showToast(t("orders.voidReasonRequired"), "error");
      return;
    }

    setIsVoiding(true);
    try {
      const res = await fetch(`/api/orders/${voidTarget.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: trimmedReason }),
      });
      const body = (await res.json().catch(() => null)) as
        | OrderDetailDto
        | { error?: string }
        | null;
      if (!res.ok) {
        const msg =
          body && "error" in body && typeof body.error === "string"
            ? body.error
            : t("orders.voidError");
        showToast(msg, "error");
        return;
      }

      const voided = body as OrderDetailDto;
      setVoidTarget(null);
      setVoidReason("");
      showToast(
        t("orders.voidSuccess", { orderNumber: voided.orderNumber }),
        "success",
      );
      void fetchOrders(
        {
          datePreset,
          status: statusFilter,
          search: debouncedSearch,
          orderType: orderTypeFilter,
          paymentMethod: paymentMethodFilter,
        },
        false,
      );
    } catch {
      showToast(t("common.networkError"), "error");
    } finally {
      setIsVoiding(false);
    }
  };

  const handleSelectOrder = (order: OrderDetailDto) => {
    setSelectedOrderId(order.id);
    // Open slide-over drawer automatically on tablet portrait / <lg viewports
    if (window.innerWidth < 1024) {
      setMobileDetailOpen(true);
    }
  };

  const reprintReceiptInput: ReceiptFormatInput | null = useMemo(() => {
    if (!reprintOrder) return null;
    return {
      store,
      isSettled: reprintOrder.status === "PAID",
      orderStatus: reprintOrder.status,
      orderNumber: reprintOrder.orderNumber,
      createdAt: reprintOrder.createdAt,
      orderType: reprintOrder.orderType,
      customerName: reprintOrder.customerName,
      orderNote: reprintOrder.note,
      items: reprintOrder.items.map((item) => ({
        qty: item.qty,
        name: item.itemName,
        pricingMode: item.pricingMode,
        weightUnit: item.weightUnit,
        weightGrams: item.weightGrams,
        unitPriceIdr: item.unitPriceIdr,
        variantSummary: item.variantSummary,
        itemNote: item.itemNote,
        lineTotalIdr: item.lineTotalIdr,
      })),
      subtotalIdr: reprintOrder.subtotalIdr,
      discountIdr: reprintOrder.discountIdr,
      appliedCharges: reprintOrder.charges.map((chg) => ({
        name: chg.chargeName,
        pricingType: chg.pricingType,
        rateOrValue: chg.rateOrValue,
        amountIdr: chg.amountIdr,
      })),
      grandTotalIdr: reprintOrder.grandTotalIdr,
      paymentMethod: reprintOrder.paymentMethod,
      cashReceivedIdr: reprintOrder.cashReceivedIdr,
      changeDueIdr: reprintOrder.changeDueIdr,
    };
  }, [reprintOrder, store]);

  return (
    <div className="flex h-full min-h-0 bg-canvas">
      {/* Left Master Pane */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-col gap-3 border-b border-border-subtle bg-canvas px-4 pt-4 pb-3.5 md:gap-4 md:px-5 md:pt-5 md:pb-4">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-3 md:flex-wrap">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-ink-primary md:text-2xl">
                {t("orders.title")}
              </h1>
              <p className="mt-0.5 truncate text-xs text-ink-secondary tabular-nums md:text-sm">
                <span className="md:hidden">
                  {t("orders.subtitleMobile", {
                    count: kpi.completedCount,
                    preset: currentPresetLabel,
                  })}
                </span>
                <span className="hidden md:inline">
                  {t("orders.subtitleDesktop", {
                    count: kpi.completedCount,
                    storeName: store.name,
                  })}
                </span>
              </p>
            </div>

            {/* Mobile Date Preset Trigger Pill */}
            <button
              type="button"
              onClick={() => setDateSheetOpen(true)}
              aria-label={t("orders.dateRangeAria")}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink-primary transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-primary md:hidden"
            >
              <Calendar
                className="size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>{currentPresetLabel}</span>
            </button>

            {/* Desktop/Tablet Date Preset Select */}
            <label className="relative hidden min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 text-sm font-medium text-ink-primary transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 hover:border-border-strong md:inline-flex">
              <Calendar
                className="size-4 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <select
                value={datePreset}
                onChange={(e) =>
                  setDatePreset(e.target.value as OrderDatePreset)
                }
                aria-label={t("orders.dateRangeAria")}
                className="min-h-11 cursor-pointer bg-transparent pr-1 text-sm font-semibold text-ink-primary focus:outline-none"
              >
                {DATE_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {t(preset.labelKey)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* 3-Card Daily KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5 md:gap-3">
            <div className="rounded-2xl border border-border-subtle bg-surface p-3 md:px-4 md:py-3.5">
              <p className="truncate text-[11px] font-medium text-ink-secondary md:text-xs">
                {t("orders.kpiTotalSales")}
              </p>
              <p className="mt-1 truncate text-base font-bold text-primary tabular-nums md:text-lg xl:text-xl">
                <span className="md:hidden">
                  {formatIdrCompact(kpi.totalSalesIdr)}
                </span>
                <span className="hidden md:inline">
                  {formatIdr(kpi.totalSalesIdr)}
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-surface p-3 md:px-4 md:py-3.5">
              <p className="truncate text-[11px] font-medium text-ink-secondary md:text-xs">
                {t("orders.kpiCompleted")}
              </p>
              <p className="mt-1 truncate text-base font-bold text-ink-primary tabular-nums md:text-lg xl:text-xl">
                {kpi.completedCount}
              </p>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-surface p-3 md:px-4 md:py-3.5">
              <p className="truncate text-[11px] font-medium text-ink-secondary md:text-xs">
                {t("orders.kpiAvgOrder")}
              </p>
              <p className="mt-1 truncate text-base font-bold text-ink-primary tabular-nums md:text-lg xl:text-xl">
                <span className="md:hidden">
                  {formatIdrCompact(kpi.averageOrderIdr)}
                </span>
                <span className="hidden md:inline">
                  {formatIdr(kpi.averageOrderIdr)}
                </span>
              </p>
            </div>
          </div>

          {/* Search */}
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder={t("orders.searchPlaceholder")}
            aria-label={t("orders.searchAria")}
          />

          {/* Mobile Single Combinable Filter Chip Row (M08) */}
          <div
            className="-mx-4 scrollbar-none flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-0.5 md:hidden"
            role="group"
            aria-label={t("orders.filterAria")}
          >
            <Chip
              selected={
                orderTypeFilter === "ALL" && paymentMethodFilter === "ALL"
              }
              showCheck={false}
              onClick={() => {
                setOrderTypeFilter("ALL");
                setPaymentMethodFilter("ALL");
              }}
              className="shrink-0 px-3 text-xs font-semibold"
            >
              {t("common.all")}
            </Chip>

            {ORDER_TYPE_FILTERS.filter((o) => o.value !== "ALL").map((opt) => (
              <Chip
                key={opt.value}
                selected={orderTypeFilter === opt.value}
                showCheck={false}
                onClick={() =>
                  setOrderTypeFilter((prev) =>
                    prev === opt.value ? "ALL" : opt.value,
                  )
                }
                className="shrink-0 px-3 text-xs font-semibold"
              >
                {t(opt.labelKey)}
              </Chip>
            ))}

            <span
              className="mx-0.5 h-5 w-px shrink-0 bg-border-strong"
              aria-hidden="true"
            />

            {PAYMENT_METHOD_FILTERS.filter((o) => o.value !== "ALL").map(
              (opt) => (
                <Chip
                  key={opt.value}
                  selected={paymentMethodFilter === opt.value}
                  showCheck={false}
                  onClick={() =>
                    setPaymentMethodFilter((prev) =>
                      prev === opt.value ? "ALL" : opt.value,
                    )
                  }
                  className="shrink-0 px-3 text-xs font-semibold"
                >
                  {t(opt.labelKey)}
                </Chip>
              ),
            )}
          </div>

          {/* Mobile Status Filter Strip */}
          <div
            className="scrollbar-none flex items-center gap-1.5 overflow-x-auto md:hidden"
            role="group"
            aria-label={t("orders.filterStatusAria")}
          >
            {STATUS_FILTERS.map((opt) => (
              <Chip
                key={opt.value}
                selected={statusFilter === opt.value}
                showCheck={false}
                onClick={() => setStatusFilter(opt.value)}
                className="shrink-0 px-3 text-xs font-semibold"
              >
                <span>{t(opt.labelKey)}</span>
                {opt.value === "OPEN" && kpi.openCount > 0 ? (
                  <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-cat-bakery-bg px-1.5 text-[10px] font-bold text-cat-bakery-fg tabular-nums">
                    {kpi.openCount}
                  </span>
                ) : null}
              </Chip>
            ))}
          </div>

          {/* Desktop/Tablet Combinable Filter Groups */}
          <div className="hidden flex-col gap-2 md:flex">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={t("orders.filterStatusAria")}
            >
              <span className="mr-1 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t("orders.filterStatus")}
              </span>
              {STATUS_FILTERS.map((opt) => (
                <Chip
                  key={opt.value}
                  selected={statusFilter === opt.value}
                  showCheck={false}
                  onClick={() => setStatusFilter(opt.value)}
                  className="min-w-11 px-3 text-xs font-semibold"
                >
                  <span>{t(opt.labelKey)}</span>
                  {opt.value === "OPEN" && kpi.openCount > 0 ? (
                    <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-cat-bakery-bg px-1.5 text-[10px] font-bold text-cat-bakery-fg tabular-nums">
                      {kpi.openCount}
                    </span>
                  ) : null}
                </Chip>
              ))}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={t("orders.filterTypeAria")}
            >
              <span className="mr-1 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t("orders.filterType")}
              </span>
              {ORDER_TYPE_FILTERS.map((opt) => (
                <Chip
                  key={opt.value}
                  selected={orderTypeFilter === opt.value}
                  showCheck={false}
                  onClick={() => setOrderTypeFilter(opt.value)}
                  className="min-w-11 px-3 text-xs font-semibold"
                >
                  {t(opt.labelKey)}
                </Chip>
              ))}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={t("orders.filterPaymentAria")}
            >
              <span className="mr-1 text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
                {t("orders.filterPayment")}
              </span>
              {PAYMENT_METHOD_FILTERS.map((opt) => (
                <Chip
                  key={opt.value}
                  selected={paymentMethodFilter === opt.value}
                  showCheck={false}
                  onClick={() => setPaymentMethodFilter(opt.value)}
                  className="min-w-11 px-3 text-xs font-semibold"
                >
                  {t(opt.labelKey)}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Master Order List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 md:px-5 md:py-4">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-ink-secondary">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>{t("orders.loading")}</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
                <ReceiptText className="size-6" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-bold text-ink-primary">
                {t("orders.emptyTitle")}
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink-secondary">
                {hasActiveFilters
                  ? t("orders.emptyFilteredDesc")
                  : t("orders.emptyDesc")}
              </p>
              {hasActiveFilters ? (
                <Button
                  variant="outlined"
                  onClick={handleResetFilters}
                  className="mt-4"
                >
                  {t("common.resetFilter")}
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {orders.map((order) => {
                const isSelected = order.id === selectedOrderId;
                const itemCount = order.items.reduce(
                  (sum, item) => sum + item.qty,
                  0,
                );
                const customer =
                  order.customerName.trim() || t("common.generalCustomer");

                return (
                  <button
                    key={order.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectOrder(order)}
                    className={cn(
                      "flex w-full cursor-pointer flex-col gap-2 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:p-4",
                      isSelected
                        ? "border-border-subtle bg-surface hover:border-border-strong md:border-2 md:border-primary md:bg-primary-tint"
                        : "border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-subtle",
                    )}
                  >
                    {/* Mobile Card Layout (M08) */}
                    <div className="flex w-full items-center gap-3 md:hidden">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
                        <ReceiptText className="size-5" aria-hidden="true" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-bold text-ink-primary tabular-nums">
                            {order.orderNumber} • {customer}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary">
                          <span className="tabular-nums">
                            {formatWibTime(order.createdAt)} •{" "}
                            {getOrderTypeLabel(order.orderType, language)} •{" "}
                            {getPaymentMethodLabel(
                              order.paymentMethod,
                              language,
                            )}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <Badge
                            variant={
                              (order.status === "PAID"
                                ? "success"
                                : order.status === "OPEN"
                                  ? "warning"
                                  : "danger") as BadgeVariant
                            }
                          >
                            {order.status === "PAID"
                              ? t("common.paid")
                              : order.status === "OPEN"
                                ? t("orders.statusOpen")
                                : t("orders.statusVoid")}
                          </Badge>
                          <span className="text-xs text-ink-muted tabular-nums">
                            {t("common.itemCount", { count: itemCount })}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-sm font-bold text-primary tabular-nums">
                          {formatIdr(order.grandTotalIdr)}
                        </span>
                        <ChevronRight
                          className="size-4 text-ink-muted"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {/* Desktop/Tablet Card Layout */}
                    <div className="hidden w-full flex-col gap-2 md:flex">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-ink-primary tabular-nums">
                              {order.orderNumber}
                            </span>
                            <Badge
                              variant={
                                (order.status === "PAID"
                                  ? "success"
                                  : order.status === "OPEN"
                                    ? "warning"
                                    : "danger") as BadgeVariant
                              }
                              className="tabular-nums"
                            >
                              {order.status === "PAID"
                                ? t("orders.paidItemBadge", { count: itemCount })
                                : order.status === "OPEN"
                                  ? t("orders.openItemBadge", {
                                      count: itemCount,
                                    })
                                  : t("orders.voidItemBadge", {
                                      count: itemCount,
                                    })}
                            </Badge>
                          </div>
                          <p className="mt-1 truncate text-sm font-medium text-ink-primary">
                            {customer}
                          </p>
                        </div>
                        <span className="shrink-0 text-base font-bold text-primary tabular-nums">
                          {formatIdr(order.grandTotalIdr)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                        <span className="tabular-nums">
                          {formatWibTime(order.createdAt)} WIB •{" "}
                          {getOrderTypeLabel(order.orderType, language)}
                        </span>
                        <Badge variant="neutral">
                          {getPaymentMethodLabel(order.paymentMethod, language)}
                        </Badge>
                      </div>
                    </div>
                  </button>
                );
              })}

              {nextCursor ? (
                <div className="pt-2">
                  <Button
                    variant="outlined"
                    onClick={handleLoadMore}
                    disabled={isLoadingMore}
                    className="w-full"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>{t("orders.loadingMore")}</span>
                      </>
                    ) : (
                      <span>{t("common.loadMore")}</span>
                    )}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* Right 460px Detail Pane (lg+) */}
      <aside
        aria-label={t("orders.detailPaneAria")}
        className="hidden h-full w-[460px] shrink-0 border-l border-border-subtle bg-surface lg:block"
      >
        <OrderDetailPane
          store={store}
          order={selectedOrder}
          onReprint={(ord) => setReprintOrder(ord)}
          onRequestVoid={handleRequestVoid}
          canAccessPos={canAccessPos}
          canVoidPaid={canVoidPaid}
        />
      </aside>

      {/* Mobile Date Preset Sheet (M08) */}
      <Modal
        open={dateSheetOpen}
        onClose={() => setDateSheetOpen(false)}
        mobileSheet
        title={t("orders.dateRangeTitle")}
        className="md:hidden"
        bodyClassName="px-4 py-3"
      >
        <div className="flex flex-col gap-2">
          {DATE_PRESETS.map((preset) => {
            const active = datePreset === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setDatePreset(preset.value);
                  setDateSheetOpen(false);
                }}
                className={cn(
                  "flex min-h-12 w-full cursor-pointer items-center justify-between rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                  active
                    ? "border-primary bg-active-pill text-on-primary-container"
                    : "border-border-subtle bg-surface text-ink-primary hover:bg-surface-subtle",
                )}
              >
                <span>{t(preset.labelKey)}</span>
                {active ? (
                  <Check className="size-4 shrink-0" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Slide-Over / Full-Screen Detail Drawer (M09 on <md, Right Drawer on md–lg) */}
      <SlideOverDrawer
        open={mobileDetailOpen && Boolean(selectedOrder)}
        onClose={() => setMobileDetailOpen(false)}
        title={selectedOrder?.orderNumber ?? t("orders.detailFallbackTitle")}
        mobileVariant="fullscreen"
        headerActions={
          isMobile && selectedOrder ? (
            <Badge
              variant={
                selectedOrder.status === "PAID"
                  ? "success"
                  : selectedOrder.status === "OPEN"
                    ? "warning"
                    : "danger"
              }
              className="shrink-0"
            >
              {selectedOrder.status === "PAID"
                ? t("common.paid")
                : selectedOrder.status === "OPEN"
                  ? t("orders.statusOpen")
                  : t("orders.statusVoid")}
            </Badge>
          ) : undefined
        }
        width="440"
        bodyClassName="overflow-hidden p-0"
      >
        <OrderDetailPane
          store={store}
          hideHeader
          hideStatusBadge={isMobile}
          order={selectedOrder}
          onReprint={(ord) => setReprintOrder(ord)}
          onRequestVoid={handleRequestVoid}
          canAccessPos={canAccessPos}
          canVoidPaid={canVoidPaid}
        />
      </SlideOverDrawer>

      {/* Void / Cancel Order Confirmation Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => {
          if (!isVoiding) {
            setVoidTarget(null);
            setVoidReason("");
          }
        }}
        title={
          voidTarget?.status === "OPEN"
            ? t("orders.voidOpenModalTitle", {
                orderNumber: voidTarget.orderNumber,
              })
            : t("orders.voidPaidModalTitle", {
                orderNumber: voidTarget?.orderNumber ?? "",
              })
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outlined"
              disabled={isVoiding}
              onClick={() => {
                setVoidTarget(null);
                setVoidReason("");
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={
                isVoiding ||
                (voidTarget?.status === "PAID" && voidReason.trim().length < 3)
              }
              onClick={handleConfirmVoid}
            >
              {isVoiding ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{t("orders.voidConfirmCta")}</span>
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm/relaxed text-ink-secondary">
            {voidTarget?.status === "OPEN"
              ? t("orders.voidOpenModalDesc")
              : t("orders.voidPaidModalDesc")}
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-ink-primary">
              {voidTarget?.status === "PAID"
                ? t("orders.voidReasonLabelRequired")
                : t("orders.voidReasonLabelOptional")}
            </span>
            <textarea
              rows={3}
              maxLength={300}
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder={t("orders.voidReasonPlaceholder")}
              className="w-full rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
        </div>
      </Modal>

      {/* Reprint 58mm Receipt Modal */}
      {reprintOrder && reprintReceiptInput ? (
        <ReceiptPreviewModal
          open
          onClose={() => setReprintOrder(null)}
          receiptInput={reprintReceiptInput}
        />
      ) : null}
    </div>
  );
}
