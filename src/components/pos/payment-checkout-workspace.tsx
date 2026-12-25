"use client";

import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Loader2,
  NotebookPen,
  Printer,
  QrCode,
  ShoppingBag,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { useCart } from "@/components/pos/cart-provider";
import { ReceiptPreviewModal } from "@/components/pos/receipt-preview-modal";
import { TouchNumericKeypad } from "@/components/pos/touch-numeric-keypad";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr, generateUuidV4 } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { formatChargeRowLabel } from "@/lib/pos/pricing";
import { formatMenuPrice, formatWeightGrams } from "@/lib/pos/weight";
import { getQuickCashOptions } from "@/lib/pos/quick-cash";
import {
  getOrderTypeLabel,
  type ReceiptFormatInput,
} from "@/lib/pos/receipt-formatter";
import type {
  OrderDetailDto,
  PosPaymentMethod,
  PosStoreInfo,
} from "@/lib/pos/types";

const MAX_CASH_DIGITS = 10; // up to Rp 9.999.999.999

const PAYMENT_METHODS: Array<{
  id: PosPaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { id: "CASH", label: "Tunai", icon: Banknote },
  { id: "QRIS", label: "QRIS", icon: QrCode },
  { id: "CARD", label: "Kartu", icon: CreditCard },
];

function parseCashDigits(digits: string): number {
  const clean = digits.replace(/\D/g, "");
  if (!clean) return 0;
  return Number.parseInt(clean, 10) || 0;
}

export interface PaymentCheckoutWorkspaceProps {
  store: PosStoreInfo;
  initialOpenOrder?: OrderDetailDto | null;
}

export function PaymentCheckoutWorkspace({
  store,
  initialOpenOrder = null,
}: PaymentCheckoutWorkspaceProps) {
  const router = useRouter();
  const { state, breakdown, totalQty, clearCart } = useCart();
  const { showToast } = useToast();
  const { t, language } = useI18n();

  const isSettlingDirectOpenOrder = Boolean(initialOpenOrder);
  const settlingOrderId = initialOpenOrder?.id ?? state.editingOrderId ?? null;
  const settlingOrderNumber =
    initialOpenOrder?.orderNumber ?? state.editingOrderNumber ?? null;
  const backHref = isSettlingDirectOpenOrder ? "/pesanan" : "/kasir";

  const activeItems = useMemo(() => {
    if (initialOpenOrder) {
      return initialOpenOrder.items.map((item) => ({
        lineKey: item.id,
        name: item.itemName,
        qty: item.qty,
        pricingMode: item.pricingMode,
        weightUnit: item.weightUnit,
        weightGrams: item.weightGrams,
        unitPriceIdr: item.unitPriceIdr,
        variantSummary: item.variantSummary,
        itemNote: item.itemNote,
        lineTotalIdr: item.lineTotalIdr,
      }));
    }
    return state.items;
  }, [initialOpenOrder, state.items]);

  const activeBreakdown = useMemo(() => {
    if (initialOpenOrder) {
      return {
        itemCount: initialOpenOrder.items.reduce((sum, i) => sum + i.qty, 0),
        subtotalIdr: initialOpenOrder.subtotalIdr,
        discountIdr: initialOpenOrder.discountIdr,
        taxableBaseIdr: Math.max(
          0,
          initialOpenOrder.subtotalIdr - initialOpenOrder.discountIdr,
        ),
        appliedCharges: initialOpenOrder.charges.map((chg) => ({
          chargeId: chg.chargeId ?? chg.id,
          name: chg.chargeName,
          pricingType: chg.pricingType,
          rateOrValue: chg.rateOrValue,
          amountIdr: chg.amountIdr,
        })),
        chargesTotalIdr: initialOpenOrder.chargesTotalIdr,
        grandTotalIdr: initialOpenOrder.grandTotalIdr,
      };
    }
    return breakdown;
  }, [initialOpenOrder, breakdown]);

  const activeTotalQty = initialOpenOrder ? activeBreakdown.itemCount : totalQty;
  const activeOrderType = initialOpenOrder
    ? initialOpenOrder.orderType
    : state.orderType;
  const activeCustomerName = initialOpenOrder
    ? initialOpenOrder.customerName
    : state.customerName;
  const activeOrderNote = initialOpenOrder
    ? initialOpenOrder.note
    : state.orderNote;

  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("CASH");
  // Tracks user cash edits anchored to the current grandTotalIdr so initial
  // state always pre-fills cleanly with Uang Pas without effect loops.
  const [cashOverride, setCashOverride] = useState<{
    baseTotal: number;
    rawDigits: string;
    replaceOnNextDigit: boolean;
  } | null>(null);

  const [previewTimestamp, setPreviewTimestamp] = useState<string | null>(null);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderDetailDto | null>(
    null,
  );

  const idempotencyKeyRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const effectiveCashState = useMemo(() => {
    if (
      cashOverride &&
      cashOverride.baseTotal === activeBreakdown.grandTotalIdr
    ) {
      return cashOverride;
    }
    return {
      baseTotal: activeBreakdown.grandTotalIdr,
      rawDigits: String(Math.max(0, activeBreakdown.grandTotalIdr)),
      replaceOnNextDigit: true,
    };
  }, [cashOverride, activeBreakdown.grandTotalIdr]);

  const cashReceivedIdr = parseCashDigits(effectiveCashState.rawDigits);
  const changeDiffIdr = cashReceivedIdr - activeBreakdown.grandTotalIdr;
  const isCashSufficient = changeDiffIdr >= 0;

  const quickCashOptions = useMemo(
    () =>
      getQuickCashOptions(
        activeBreakdown.grandTotalIdr,
        language === "EN" ? "Exact" : "Uang Pas",
      ),
    [activeBreakdown.grandTotalIdr, language],
  );

  const handleDigit = useCallback(
    (digit: string) => {
      const current = effectiveCashState;
      let nextDigits: string;

      if (current.replaceOnNextDigit) {
        nextDigits = digit === "000" ? "0" : digit;
      } else {
        const base = current.rawDigits === "0" ? "" : current.rawDigits;
        const candidate = base + digit;
        nextDigits = candidate.slice(0, MAX_CASH_DIGITS) || "0";
      }

      const normalized = nextDigits.replace(/^0+(?=\d)/, "") || "0";
      setCashOverride({
        baseTotal: activeBreakdown.grandTotalIdr,
        rawDigits: normalized,
        replaceOnNextDigit: false,
      });
    },
    [effectiveCashState, activeBreakdown.grandTotalIdr],
  );

  const handleBackspace = useCallback(() => {
    const trimmed = effectiveCashState.rawDigits.slice(0, -1);
    setCashOverride({
      baseTotal: activeBreakdown.grandTotalIdr,
      rawDigits: trimmed || "0",
      replaceOnNextDigit: false,
    });
  }, [effectiveCashState, activeBreakdown.grandTotalIdr]);

  const handleClearCash = useCallback(() => {
    setCashOverride({
      baseTotal: activeBreakdown.grandTotalIdr,
      rawDigits: "0",
      replaceOnNextDigit: true,
    });
  }, [activeBreakdown.grandTotalIdr]);

  const handleSelectQuickCash = (amount: number) => {
    setCashOverride({
      baseTotal: activeBreakdown.grandTotalIdr,
      rawDigits: String(amount),
      replaceOnNextDigit: true,
    });
  };

  const handleMobileCashChange = (value: string) => {
    const clean = value.replace(/\D/g, "").slice(0, MAX_CASH_DIGITS);
    const normalized = clean ? clean.replace(/^0+(?=\d)/, "") : "";
    setCashOverride({
      baseTotal: activeBreakdown.grandTotalIdr,
      rawDigits: normalized,
      replaceOnNextDigit: false,
    });
  };

  const handleOpenPreview = () => {
    setPreviewTimestamp(new Date().toISOString());
  };

  const handleCloseSuccessModal = useCallback(() => {
    setCompletedOrder(null);
    router.push(backHref);
  }, [router, backHref]);

  const handleConfirmPayment = async () => {
    if (submittingRef.current || activeItems.length === 0) return;
    if (paymentMethod === "CASH" && !isCashSufficient) return;

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      let response: Response;

      if (initialOpenOrder) {
        response = await fetch(`/api/orders/${initialOpenOrder.id}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentMethod,
            cashReceivedIdr: paymentMethod === "CASH" ? cashReceivedIdr : null,
            expectedGrandTotalIdr: activeBreakdown.grandTotalIdr,
          }),
        });
      } else if (state.editingOrderId) {
        response = await fetch(`/api/orders/${state.editingOrderId}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentMethod,
            cashReceivedIdr: paymentMethod === "CASH" ? cashReceivedIdr : null,
            expectedGrandTotalIdr: activeBreakdown.grandTotalIdr,
            orderType: state.orderType,
            customerName: state.customerName.trim(),
            note: state.orderNote.trim(),
            discountIdr: activeBreakdown.discountIdr,
            items: state.items.map((line) => ({
              menuItemId: line.menuItemId,
              selectedOptionIds: line.selectedOptions.map(
                (opt) => opt.optionId,
              ),
              itemNote: line.itemNote,
              qty: line.qty,
              weightGrams:
                line.pricingMode === "WEIGHT" ? line.weightGrams : null,
            })),
            appliedChargeIds: state.appliedChargeIds,
            openChargeAmounts: state.openChargeAmounts,
          }),
        });
      } else {
        if (!idempotencyKeyRef.current) {
          idempotencyKeyRef.current = generateUuidV4();
        }
        response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idempotencyKey: idempotencyKeyRef.current,
            status: "PAID",
            orderType: state.orderType,
            customerName: state.customerName.trim(),
            note: state.orderNote.trim(),
            discountIdr: activeBreakdown.discountIdr,
            paymentMethod,
            cashReceivedIdr: paymentMethod === "CASH" ? cashReceivedIdr : null,
            expectedGrandTotalIdr: activeBreakdown.grandTotalIdr,
            items: state.items.map((line) => ({
              menuItemId: line.menuItemId,
              selectedOptionIds: line.selectedOptions.map(
                (opt) => opt.optionId,
              ),
              itemNote: line.itemNote,
              qty: line.qty,
              weightGrams:
                line.pricingMode === "WEIGHT" ? line.weightGrams : null,
            })),
            appliedChargeIds: state.appliedChargeIds,
            openChargeAmounts: state.openChargeAmounts,
          }),
        });
      }

      const body = (await response.json().catch(() => null)) as
        | OrderDetailDto
        | { error?: string; updatedGrandTotalIdr?: number }
        | null;

      if (!response.ok) {
        if (response.status >= 400 && response.status < 500) {
          idempotencyKeyRef.current = null;
        }
        const message =
          body && "error" in body && typeof body.error === "string"
            ? body.error
            : t("payment.saveError");
        showToast(message, "error");
        return;
      }

      idempotencyKeyRef.current = null;
      const savedOrder = body as OrderDetailDto;
      setPreviewTimestamp(null);
      setCompletedOrder(savedOrder);
      if (!isSettlingDirectOpenOrder) {
        clearCart();
      }
    } catch {
      showToast(t("payment.networkError"), "error");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const draftReceiptInput: ReceiptFormatInput | null = useMemo(() => {
    if (!previewTimestamp) return null;
    return {
      store,
      isSettled: false,
      orderNumber: settlingOrderNumber ?? undefined,
      createdAt: previewTimestamp,
      orderType: activeOrderType,
      customerName: activeCustomerName,
      orderNote: activeOrderNote,
      items: activeItems.map((line) => ({
        qty: line.qty,
        name: line.name,
        pricingMode: line.pricingMode,
        weightUnit: line.weightUnit,
        weightGrams: line.weightGrams,
        unitPriceIdr: line.unitPriceIdr,
        variantSummary: line.variantSummary,
        itemNote: line.itemNote,
        lineTotalIdr: line.lineTotalIdr,
      })),
      subtotalIdr: activeBreakdown.subtotalIdr,
      discountIdr: activeBreakdown.discountIdr,
      appliedCharges: activeBreakdown.appliedCharges,
      grandTotalIdr: activeBreakdown.grandTotalIdr,
      paymentMethod,
    };
  }, [
    store,
    previewTimestamp,
    settlingOrderNumber,
    activeOrderType,
    activeCustomerName,
    activeOrderNote,
    activeItems,
    activeBreakdown,
    paymentMethod,
  ]);

  const settledReceiptInput: ReceiptFormatInput | null = useMemo(() => {
    if (!completedOrder) return null;
    return {
      store,
      isSettled: true,
      orderNumber: completedOrder.orderNumber,
      createdAt: completedOrder.createdAt,
      orderType: completedOrder.orderType,
      customerName: completedOrder.customerName,
      orderNote: completedOrder.note,
      items: completedOrder.items.map((item) => ({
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
      subtotalIdr: completedOrder.subtotalIdr,
      discountIdr: completedOrder.discountIdr,
      appliedCharges: completedOrder.charges.map((chg) => ({
        name: chg.chargeName,
        pricingType: chg.pricingType,
        rateOrValue: chg.rateOrValue,
        amountIdr: chg.amountIdr,
      })),
      grandTotalIdr: completedOrder.grandTotalIdr,
      paymentMethod: completedOrder.paymentMethod,
      cashReceivedIdr: completedOrder.cashReceivedIdr,
      changeDueIdr: completedOrder.changeDueIdr,
    };
  }, [completedOrder, store]);

  const isEmptyCart = activeItems.length === 0 && !completedOrder;
  const canConfirm =
    activeItems.length > 0 &&
    !isSubmitting &&
    (paymentMethod !== "CASH" || isCashSufficient);

  const customerLabel =
    activeCustomerName.trim() || t("common.generalCustomer");
  const orderTypeLabel = getOrderTypeLabel(activeOrderType, language);

  const mobileBreakdownParts = [
    `Subtotal ${formatIdr(activeBreakdown.subtotalIdr)}`,
    ...(activeBreakdown.discountIdr > 0
      ? [`${t("pos.discountLabel")} -${formatIdr(activeBreakdown.discountIdr)}`]
      : []),
    ...activeBreakdown.appliedCharges.map(
      (chg) => `${chg.name} ${formatIdr(chg.amountIdr)}`,
    ),
  ];

  if (isEmptyCart) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-canvas px-6 py-12 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
          <ShoppingBag className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-ink-primary">
          {t("payment.emptyTitle")}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-ink-secondary">
          {t("payment.emptyDesc")}
        </p>
        <Link
          href="/kasir"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("common.backToRegister")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Mobile Top Bar (M06) */}
      <MobileTopBar
        title={
          settlingOrderNumber
            ? `${t("payment.title")} • ${settlingOrderNumber}`
            : t("payment.title")
        }
        backHref={backHref}
        backLabel={
          isSettlingDirectOpenOrder
            ? t("orders.backToOrders")
            : t("common.backToRegister")
        }
      />

      {/* Top Bar (72px, md+) */}
      <header className="hidden min-h-[72px] shrink-0 items-center justify-between gap-4 border-b border-border-subtle bg-surface px-5 py-3 md:flex">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={backHref}
            aria-label={
              isSettlingDirectOpenOrder
                ? t("orders.backToOrders")
                : t("common.backToRegister")
            }
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-xl font-bold text-ink-primary">
                {t("payment.title")}
              </h1>
              {settlingOrderId && settlingOrderNumber ? (
                <Badge variant="neutral" className="tabular-nums">
                  {settlingOrderNumber}
                </Badge>
              ) : null}
            </div>
            <p className="truncate text-xs text-ink-secondary">
              {t("payment.subtitle", {
                customer: customerLabel,
                orderType: orderTypeLabel,
              })}
            </p>
          </div>
        </div>

        <Button
          variant="outlined"
          onClick={handleOpenPreview}
          disabled={activeItems.length === 0}
          className="shrink-0"
        >
          <Printer className="size-4 shrink-0" aria-hidden="true" />
          <span>{t("payment.previewReceipt")}</span>
        </Button>
      </header>

      {/* Main 2-Column Checkout Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-4 md:gap-5 lg:h-full lg:flex-row lg:overflow-hidden">
          {/* Tablet Portrait (md–lg): Collapsible Order Summary Accordion */}
          <section
            aria-label={t("payment.orderSummaryAria")}
            className="hidden shrink-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface md:flex lg:hidden"
          >
            <button
              type="button"
              aria-expanded={summaryExpanded}
              aria-controls="portrait-order-summary-body"
              onClick={() => setSummaryExpanded((prev) => !prev)}
              className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <h2 className="shrink-0 text-sm font-bold text-ink-primary">
                  {t("payment.orderSummaryTitle")}
                </h2>
                <Badge variant="primary" className="shrink-0 tabular-nums">
                  {t("common.itemCount", { count: activeTotalQty })}
                </Badge>
                <span className="truncate text-xs text-ink-secondary">
                  {customerLabel} • {orderTypeLabel}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-bold text-primary tabular-nums">
                  {formatIdr(activeBreakdown.grandTotalIdr)}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-ink-secondary transition-transform",
                    summaryExpanded && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </div>
            </button>

            {summaryExpanded ? (
              <div
                id="portrait-order-summary-body"
                className="flex max-h-[260px] flex-col gap-3 overflow-y-auto border-t border-border-subtle px-4 py-3.5"
              >
                <div className="flex flex-col gap-2">
                  {activeItems.map((line) => (
                    <div
                      key={line.lineKey}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-surface-subtle p-2.5"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md bg-active-pill px-1.5 text-xs font-bold text-on-primary-container tabular-nums">
                          {line.pricingMode === "WEIGHT" &&
                          line.weightGrams &&
                          line.weightUnit
                            ? formatWeightGrams(
                                line.weightGrams,
                                line.weightUnit,
                                language,
                              )
                            : `${line.qty}×`}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink-primary">
                            {line.name}
                          </p>
                          {line.pricingMode === "WEIGHT" && line.weightUnit ? (
                            <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                              {formatMenuPrice(
                                line.unitPriceIdr,
                                "WEIGHT",
                                line.weightUnit,
                              )}
                            </p>
                          ) : null}
                          {line.variantSummary ? (
                            <p className="mt-0.5 text-xs text-ink-secondary">
                              {line.variantSummary}
                            </p>
                          ) : null}
                          {line.itemNote ? (
                            <p className="mt-0.5 text-xs text-ink-muted italic">
                              {t("payment.notePrefix")}: {line.itemNote}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-ink-primary tabular-nums">
                        {formatIdr(line.lineTotalIdr)}
                      </span>
                    </div>
                  ))}

                  {activeOrderNote.trim() ? (
                    <div className="flex items-start gap-2 rounded-xl border border-dashed border-border-strong bg-canvas px-3 py-2 text-xs text-ink-secondary">
                      <NotebookPen
                        className="mt-0.5 size-3.5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span>{activeOrderNote.trim()}</span>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5 rounded-xl bg-canvas p-3 text-sm">
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>{t("pos.subtotalLabel", { count: activeTotalQty })}</span>
                    <span className="font-medium text-ink-primary tabular-nums">
                      {formatIdr(activeBreakdown.subtotalIdr)}
                    </span>
                  </div>
                  {activeBreakdown.discountIdr > 0 ? (
                    <div className="flex items-center justify-between text-ink-secondary">
                      <span>{t("pos.discountLabel")}</span>
                      <span className="font-medium text-danger tabular-nums">
                        -{formatIdr(activeBreakdown.discountIdr)}
                      </span>
                    </div>
                  ) : null}
                  {activeBreakdown.appliedCharges.map((chg) => (
                    <div
                      key={chg.chargeId}
                      className="flex items-center justify-between text-ink-secondary"
                    >
                      <span>{formatChargeRowLabel(chg)}</span>
                      <span className="font-medium text-ink-primary tabular-nums">
                        {formatIdr(chg.amountIdr)}
                      </span>
                    </div>
                  ))}
                  <div className="my-1 border-t border-border-subtle" />
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink-primary">
                      {t("pos.totalBill")}
                    </span>
                    <span className="text-base font-bold text-primary tabular-nums">
                      {formatIdr(activeBreakdown.grandTotalIdr)}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Left Column: Order Summary (440px on lg+, hidden below lg) */}
          <section
            aria-label={t("payment.orderSummaryAria")}
            className="hidden min-h-0 flex-col rounded-2xl border border-border-subtle bg-surface lg:flex lg:w-[440px] lg:shrink-0"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-5 py-4">
              <h2 className="text-base font-bold text-ink-primary">
                {t("payment.orderSummaryTitle")}
              </h2>
              <Badge variant="primary" className="tabular-nums">
                {t("common.itemCount", { count: activeTotalQty })}
              </Badge>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-border-subtle bg-surface-subtle px-5 py-3 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
                <User className="size-3.5 text-ink-muted" aria-hidden="true" />
                {customerLabel}
              </span>
              <Badge variant="neutral">{orderTypeLabel}</Badge>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-4">
              {activeItems.map((line) => (
                <div
                  key={line.lineKey}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-surface-subtle p-3"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-active-pill px-1.5 text-xs font-bold text-on-primary-container tabular-nums">
                      {line.pricingMode === "WEIGHT" &&
                      line.weightGrams &&
                      line.weightUnit
                        ? formatWeightGrams(
                            line.weightGrams,
                            line.weightUnit,
                            language,
                          )
                        : `${line.qty}×`}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-primary">
                        {line.name}
                      </p>
                      {line.pricingMode === "WEIGHT" && line.weightUnit ? (
                        <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                          {formatMenuPrice(
                            line.unitPriceIdr,
                            "WEIGHT",
                            line.weightUnit,
                          )}
                        </p>
                      ) : null}
                      {line.variantSummary ? (
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {line.variantSummary}
                        </p>
                      ) : null}
                      {line.itemNote ? (
                        <p className="mt-0.5 text-xs text-ink-muted italic">
                          {t("payment.notePrefix")}: {line.itemNote}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-ink-primary tabular-nums">
                    {formatIdr(line.lineTotalIdr)}
                  </span>
                </div>
              ))}

              {activeOrderNote.trim() ? (
                <div className="flex items-start gap-2 rounded-xl border border-dashed border-border-strong bg-canvas px-3 py-2.5 text-xs text-ink-secondary">
                  <NotebookPen
                    className="mt-0.5 size-3.5 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                  <span>{activeOrderNote.trim()}</span>
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-col gap-2 border-t border-border-subtle bg-canvas px-5 py-4 text-sm">
              <div className="flex items-center justify-between text-ink-secondary">
                <span>{t("pos.subtotalLabel", { count: activeTotalQty })}</span>
                <span className="font-medium text-ink-primary tabular-nums">
                  {formatIdr(activeBreakdown.subtotalIdr)}
                </span>
              </div>
              {activeBreakdown.discountIdr > 0 ? (
                <div className="flex items-center justify-between text-ink-secondary">
                  <span>{t("pos.discountLabel")}</span>
                  <span className="font-medium text-danger tabular-nums">
                    -{formatIdr(activeBreakdown.discountIdr)}
                  </span>
                </div>
              ) : null}
              {activeBreakdown.appliedCharges.map((chg) => (
                <div
                  key={chg.chargeId}
                  className="flex items-center justify-between text-ink-secondary"
                >
                  <span>{formatChargeRowLabel(chg)}</span>
                  <span className="font-medium text-ink-primary tabular-nums">
                    {formatIdr(chg.amountIdr)}
                  </span>
                </div>
              ))}
              <div className="my-1 border-t border-border-subtle" />
              <div className="flex items-center justify-between">
                <span className="font-bold text-ink-primary">
                  {t("pos.totalBill")}
                </span>
                <span className="text-lg font-bold text-primary tabular-nums">
                  {formatIdr(activeBreakdown.grandTotalIdr)}
                </span>
              </div>
            </div>
          </section>

          {/* Right Column: Payment Console */}
          <section
            aria-label={t("payment.consoleAria")}
            className="flex min-h-0 flex-1 flex-col gap-4 md:rounded-2xl md:border md:border-border-subtle md:bg-surface md:p-5 lg:overflow-y-auto"
          >
            {/* Mobile-only Teal Total Summary Card (M06) */}
            <div className="flex flex-col gap-1.5 rounded-2xl bg-primary px-4 py-4 text-white shadow-xs md:hidden">
              <p className="truncate text-xs font-medium text-white/85">
                {t("pos.totalBill")} • {customerLabel} ({orderTypeLabel})
              </p>
              <p className="text-3xl/tight font-bold tabular-nums">
                {formatIdr(activeBreakdown.grandTotalIdr)}
              </p>
              <p className="text-xs/relaxed text-white/85 tabular-nums">
                {mobileBreakdownParts.join(" + ")}
              </p>
            </div>

            {/* Desktop/Tablet Total & Live Change Banner */}
            <div className="hidden flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary-container px-5 py-4 md:flex">
              <div>
                <p className="text-xs font-semibold tracking-wide text-on-primary-container/80 uppercase">
                  {t("pos.totalBill")}
                </p>
                <p className="mt-0.5 text-[28px]/tight font-bold text-on-primary-container tabular-nums">
                  {formatIdr(activeBreakdown.grandTotalIdr)}
                </p>
              </div>

              {paymentMethod === "CASH" ? (
                <div className="flex flex-col items-start rounded-xl bg-surface px-4 py-2 shadow-xs sm:items-end">
                  <span className="text-[11px] font-medium text-ink-secondary">
                    {isCashSufficient
                      ? t("payment.change")
                      : t("payment.shortage")}
                  </span>
                  <span
                    className={cn(
                      "text-lg font-bold tabular-nums",
                      isCashSufficient ? "text-success" : "text-danger",
                    )}
                  >
                    {isCashSufficient
                      ? formatIdr(changeDiffIdr)
                      : t("payment.shortAmount", {
                          amount: formatIdr(Math.abs(changeDiffIdr)),
                        })}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-surface px-4 py-2.5 text-sm font-semibold text-primary shadow-xs">
                  <CheckCircle2
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t("payment.exactAmount")}</span>
                </div>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                {t("payment.methodHeading")}
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {PAYMENT_METHODS.map(({ id, icon: Icon }) => {
                  const selected = paymentMethod === id;
                  const methodLabel =
                    id === "CASH"
                      ? t("common.cash")
                      : id === "QRIS"
                        ? t("common.qris")
                        : t("common.card");
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPaymentMethod(id)}
                      className={cn(
                        "inline-flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:flex-row md:gap-2 md:px-3 md:py-0 md:text-sm",
                        selected
                          ? "border-primary bg-active-pill text-on-primary-container"
                          : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{methodLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cash Entry Console or Non-Cash Verification Card */}
            {paymentMethod === "CASH" ? (
              <div className="flex flex-1 flex-col gap-3">
                {/* Desktop/Tablet Uang Diterima Readout */}
                <div className="hidden flex-col gap-1.5 md:flex">
                  <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                    {t("payment.cashReceived")}
                  </span>
                  <div className="flex min-h-[52px] items-center justify-between rounded-xl border-2 border-primary bg-surface px-4">
                    <span className="text-sm font-semibold text-ink-muted">
                      Rp
                    </span>
                    <span
                      aria-live="polite"
                      className="text-2xl font-bold text-ink-primary tabular-nums"
                    >
                      {formatIdr(cashReceivedIdr).replace(/^Rp\s*/, "")}
                    </span>
                  </div>
                </div>

                {/* Quick Cash Chips */}
                <div
                  className="flex flex-wrap gap-2"
                  aria-label={t("payment.quickCashAria")}
                >
                  {quickCashOptions.map((opt) => {
                    const isSelected = cashReceivedIdr === opt.amount;
                    return (
                      <Chip
                        key={`${opt.label}-${opt.amount}`}
                        selected={isSelected}
                        showCheck={false}
                        onClick={() => handleSelectQuickCash(opt.amount)}
                        className="px-3.5 text-xs font-semibold tabular-nums"
                      >
                        {opt.label}
                      </Chip>
                    );
                  })}
                </div>

                {/* Mobile Native Numeric Cash Input (M06) */}
                <div className="flex flex-col gap-3 md:hidden">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="mobile-cash-input"
                        className="text-xs font-semibold tracking-wide text-ink-secondary uppercase"
                      >
                        {t("payment.cashReceived")}
                      </label>
                      <span
                        aria-live="polite"
                        className="text-xs font-bold text-primary tabular-nums"
                      >
                        {formatIdr(cashReceivedIdr)}
                      </span>
                    </div>
                    <Input
                      id="mobile-cash-input"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      prefix="Rp"
                      value={effectiveCashState.rawDigits}
                      onChange={(e) => handleMobileCashChange(e.target.value)}
                      placeholder="0"
                      hint={t("payment.mobileCashHint")}
                      trailingSlot={
                        <span
                          aria-hidden="true"
                          className="rounded-md bg-surface-tonal px-2 py-0.5 font-mono text-xs font-semibold text-ink-muted"
                        >
                          123
                        </span>
                      }
                      className="font-bold tabular-nums"
                    />
                  </div>

                  {/* Mobile Live Change / Shortage Card */}
                  <div
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5",
                      isCashSufficient
                        ? "border-success/25 bg-success-bg"
                        : "border-danger/25 bg-danger-bg",
                    )}
                  >
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-xs font-semibold",
                          isCashSufficient ? "text-success" : "text-danger",
                        )}
                      >
                        {isCashSufficient
                          ? t("payment.change")
                          : t("payment.shortage")}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                        {t("payment.cashReceivedInline", {
                          amount: formatIdr(cashReceivedIdr),
                        })}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-lg font-bold tabular-nums",
                        isCashSufficient ? "text-success" : "text-danger",
                      )}
                    >
                      {isCashSufficient
                        ? formatIdr(changeDiffIdr)
                        : formatIdr(Math.abs(changeDiffIdr))}
                    </span>
                  </div>
                </div>

                {/* Desktop/Tablet Touch Numeric Keypad */}
                <div className="mt-auto hidden pt-1 md:block">
                  <TouchNumericKeypad
                    onDigit={handleDigit}
                    onBackspace={handleBackspace}
                    onClear={handleClearCash}
                    disabled={isSubmitting}
                    keyboardEnabled={
                      !previewTimestamp && !completedOrder && !isSubmitting
                    }
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface-subtle px-6 py-10 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-active-pill text-primary">
                  {paymentMethod === "QRIS" ? (
                    <QrCode className="size-7" aria-hidden="true" />
                  ) : (
                    <CreditCard className="size-7" aria-hidden="true" />
                  )}
                </div>
                <h3 className="mt-4 text-base font-bold text-ink-primary">
                  {t("payment.nonCashTitle", {
                    method:
                      paymentMethod === "QRIS"
                        ? t("common.qris")
                        : t("common.card"),
                  })}
                </h3>
                <p className="mt-1 text-2xl font-bold text-primary tabular-nums">
                  {formatIdr(activeBreakdown.grandTotalIdr)}
                </p>
                <p className="mt-2 max-w-sm text-sm text-ink-secondary">
                  {paymentMethod === "QRIS"
                    ? t("payment.nonCashQrisDesc")
                    : t("payment.nonCashCardDesc")}
                </p>
              </div>
            )}

            {/* Desktop/Tablet Confirm CTA */}
            <Button
              size="lg"
              disabled={!canConfirm}
              onClick={handleConfirmPayment}
              className="mt-1 hidden min-h-[52px] w-full shrink-0 tabular-nums md:inline-flex"
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    className="size-4 shrink-0 animate-spin"
                    aria-hidden="true"
                  />
                  <span>{t("payment.submitting")}</span>
                </>
              ) : (
                <span>
                  {t("payment.confirm", {
                    total: formatIdr(activeBreakdown.grandTotalIdr),
                  })}
                </span>
              )}
            </Button>
          </section>
        </div>
      </div>

      {/* Mobile Sticky Action Bar (M06) */}
      <MobileActionBar className="flex flex-col gap-2.5">
        <Button
          variant="outlined"
          size="lg"
          onClick={handleOpenPreview}
          disabled={activeItems.length === 0}
          className="w-full"
        >
          <Printer className="size-4 shrink-0" aria-hidden="true" />
          <span>{t("payment.previewReceipt")}</span>
        </Button>

        <Button
          size="lg"
          disabled={!canConfirm}
          onClick={handleConfirmPayment}
          className="min-h-[52px] w-full tabular-nums"
        >
          {isSubmitting ? (
            <>
              <Loader2
                className="size-4 shrink-0 animate-spin"
                aria-hidden="true"
              />
              <span>{t("payment.submitting")}</span>
            </>
          ) : (
            <span>
              {t("payment.confirm", {
                total: formatIdr(activeBreakdown.grandTotalIdr),
              })}
            </span>
          )}
        </Button>
      </MobileActionBar>

      {/* Pre-payment Unsettled Receipt Preview */}
      {previewTimestamp && draftReceiptInput && !completedOrder ? (
        <ReceiptPreviewModal
          open
          onClose={() => setPreviewTimestamp(null)}
          receiptInput={draftReceiptInput}
        />
      ) : null}

      {/* Post-payment Settled Receipt Success Modal */}
      {completedOrder && settledReceiptInput ? (
        <ReceiptPreviewModal
          open
          successBanner
          onClose={handleCloseSuccessModal}
          receiptInput={settledReceiptInput}
        />
      ) : null}
    </div>
  );
}
