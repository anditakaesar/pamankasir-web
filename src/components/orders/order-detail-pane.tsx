"use client";

import {
  Ban,
  CreditCard,
  MessageCircle,
  NotebookPen,
  Pencil,
  Printer,
  ReceiptText,
} from "lucide-react";
import Link from "next/link";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { formatChargeRowLabel } from "@/lib/pos/pricing";
import { formatMenuPrice, formatWeightGrams } from "@/lib/pos/weight";
import {
  getOrderTypeLabel,
  getPaymentMethodLabel,
} from "@/lib/pos/receipt-formatter";
import type { OrderDetailDto, PosStoreInfo } from "@/lib/pos/types";
import {
  formatOrderForWhatsApp,
  shareViaWhatsApp,
} from "@/lib/pos/whatsapp-formatter";
import { formatWibDisplayDateTime } from "@/lib/pos/wib-date";

export interface OrderDetailPaneProps {
  store: PosStoreInfo;
  order: OrderDetailDto | null;
  onReprint: (order: OrderDetailDto) => void;
  onRequestVoid?: (order: OrderDetailDto) => void;
  canAccessPos?: boolean;
  canVoidPaid?: boolean;
  hideHeader?: boolean;
  hideStatusBadge?: boolean;
}

export function OrderDetailPane({
  store,
  order,
  onReprint,
  onRequestVoid,
  canAccessPos = false,
  canVoidPaid = false,
  hideHeader = false,
  hideStatusBadge = false,
}: OrderDetailPaneProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  if (!order) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-surface px-8 py-12 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
          <ReceiptText className="size-7" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-bold text-ink-primary">
          {t("orders.selectPromptTitle")}
        </h2>
        <p className="mt-1.5 max-w-xs text-sm text-ink-secondary">
          {t("orders.selectPromptDesc")}
        </p>
      </div>
    );
  }

  const totalQty = order.items.reduce((sum, item) => sum + item.qty, 0);
  const customerLabel =
    order.customerName.trim() || t("common.generalCustomer");
  const statusBadgeVariant: BadgeVariant =
    order.status === "PAID"
      ? "success"
      : order.status === "OPEN"
        ? "warning"
        : "danger";
  const statusBadgeLabel =
    order.status === "PAID"
      ? t("common.paid")
      : order.status === "OPEN"
        ? t("orders.statusOpen")
        : t("orders.statusVoid");
  const canVoidThisOrder =
    Boolean(onRequestVoid) &&
    ((order.status === "OPEN" && canAccessPos) ||
      (order.status === "PAID" && canVoidPaid));

  const handleShareWhatsApp = async () => {
    const text = formatOrderForWhatsApp({
      store,
      isSettled: order.status === "PAID",
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      customerName: order.customerName,
      orderNote: order.note,
      items: order.items.map((item) => ({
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
      subtotalIdr: order.subtotalIdr,
      discountIdr: order.discountIdr,
      appliedCharges: order.charges.map((chg) => ({
        name: chg.chargeName,
        pricingType: chg.pricingType,
        rateOrValue: chg.rateOrValue,
        amountIdr: chg.amountIdr,
      })),
      grandTotalIdr: order.grandTotalIdr,
      paymentMethod: order.paymentMethod,
      template: store.whatsappTemplate,
      language,
    });
    const result = await shareViaWhatsApp({
      text,
      channel: store.whatsappChannel ?? "WA_WEB",
    });
    if (result === "opened") {
      showToast(t("common.whatsappOpening"), "info");
    } else if (result === "copied") {
      showToast(t("common.whatsappCopied"), "success");
    } else {
      showToast(t("common.whatsappFailed"), "error");
    }
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-border-subtle px-4 py-4 md:px-5">
        {!hideHeader ? (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-ink-primary tabular-nums">
                {order.orderNumber}
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {formatWibDisplayDateTime(order.createdAt, language)}
              </p>
            </div>
            {!hideStatusBadge ? (
              <Badge variant={statusBadgeVariant} className="shrink-0">
                {statusBadgeLabel}
              </Badge>
            ) : null}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-secondary">
              {formatWibDisplayDateTime(order.createdAt, language)}
            </p>
            {!hideStatusBadge ? (
              <Badge variant={statusBadgeVariant}>{statusBadgeLabel}</Badge>
            ) : null}
          </div>
        )}

        {/* 3-col Metadata Bar */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-subtle p-3 text-xs">
          <div className="min-w-0">
            <p className="text-ink-muted">{t("orders.metaCustomer")}</p>
            <p className="mt-0.5 truncate font-semibold text-ink-primary">
              {customerLabel}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-ink-muted">{t("orders.metaOrderType")}</p>
            <p className="mt-0.5 truncate font-semibold text-ink-primary">
              {getOrderTypeLabel(order.orderType, language)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-ink-muted">{t("orders.metaPayment")}</p>
            <p className="mt-0.5 truncate font-semibold text-ink-primary">
              {getPaymentMethodLabel(order.paymentMethod, language)}
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable Items Breakdown */}
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4 md:px-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase tabular-nums">
            {t("orders.itemsHeading", { count: totalQty })}
          </span>
        </div>

        {order.items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-surface-subtle p-3"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-active-pill px-1.5 text-xs font-bold text-on-primary-container tabular-nums">
                {item.pricingMode === "WEIGHT" &&
                item.weightGrams &&
                item.weightUnit
                  ? formatWeightGrams(
                      item.weightGrams,
                      item.weightUnit,
                      language,
                    )
                  : `${item.qty}×`}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-primary">
                  {item.itemName}
                </p>
                {item.pricingMode === "WEIGHT" && item.weightUnit ? (
                  <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                    {formatMenuPrice(
                      item.unitPriceIdr,
                      "WEIGHT",
                      item.weightUnit,
                    )}
                  </p>
                ) : null}
                {item.variantSummary ? (
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {item.variantSummary}
                  </p>
                ) : null}
                {item.itemNote ? (
                  <p className="mt-0.5 text-xs text-ink-muted italic">
                    {t("common.noteLabel")}: {item.itemNote}
                  </p>
                ) : null}
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold text-ink-primary tabular-nums">
              {formatIdr(item.lineTotalIdr)}
            </span>
          </div>
        ))}

        {order.note.trim() ? (
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-border-strong bg-canvas px-3 py-2.5 text-xs text-ink-secondary">
            <NotebookPen
              className="mt-0.5 size-3.5 shrink-0 text-ink-muted"
              aria-hidden="true"
            />
            <span>{order.note.trim()}</span>
          </div>
        ) : null}

        {order.status === "VOID" ? (
          <div className="flex flex-col gap-1 rounded-xl border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-xs text-danger">
            <p className="font-semibold">{t("orders.voidedBannerTitle")}</p>
            {order.voidReason ? (
              <p className="text-danger/90">
                {t("orders.voidReasonPrefix")}: {order.voidReason}
              </p>
            ) : null}
            {order.voidedAt ? (
              <p className="text-[11px] text-danger/80">
                {formatWibDisplayDateTime(order.voidedAt, language)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Bottom Receipt Totals & Reprint CTA */}
      <div className="flex shrink-0 flex-col gap-3 border-t border-border-subtle bg-surface px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-5 md:pb-4">
        <div className="flex flex-col gap-1.5 rounded-xl bg-canvas p-3.5 text-sm">
          <div className="flex items-center justify-between text-ink-secondary">
            <span>{t("pos.subtotalLabel", { count: totalQty })}</span>
            <span className="font-medium text-ink-primary tabular-nums">
              {formatIdr(order.subtotalIdr)}
            </span>
          </div>

          {order.discountIdr > 0 ? (
            <div className="flex items-center justify-between text-ink-secondary">
              <span>{t("pos.discountLabel")}</span>
              <span className="font-medium text-danger tabular-nums">
                -{formatIdr(order.discountIdr)}
              </span>
            </div>
          ) : null}

          {order.charges.map((chg) => (
            <div
              key={chg.id}
              className="flex items-center justify-between text-ink-secondary"
            >
              <span>
                {formatChargeRowLabel({
                  chargeId: chg.chargeId ?? chg.id,
                  name: chg.chargeName,
                  pricingType: chg.pricingType,
                  rateOrValue: chg.rateOrValue,
                  amountIdr: chg.amountIdr,
                })}
              </span>
              <span className="font-medium text-ink-primary tabular-nums">
                {formatIdr(chg.amountIdr)}
              </span>
            </div>
          ))}

          <div className="my-1 border-t border-border-subtle" />

          <div className="flex items-center justify-between">
            <span className="font-bold text-ink-primary">
              <span className="md:hidden">{t("pos.totalBill")}</span>
              <span className="hidden md:inline">{t("orders.totalPaid")}</span>
            </span>
            <span className="text-base font-bold text-primary tabular-nums">
              {formatIdr(order.grandTotalIdr)}
            </span>
          </div>

          {order.paymentMethod === "CASH" &&
          typeof order.cashReceivedIdr === "number" ? (
            <div className="mt-1 flex flex-col gap-1 border-t border-dashed border-border-strong pt-2 text-xs text-ink-secondary">
              <div className="flex items-center justify-between">
                <span>{t("orders.cashReceived")}</span>
                <span className="font-medium text-ink-primary tabular-nums">
                  {formatIdr(order.cashReceivedIdr)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t("payment.change")}</span>
                <span className="font-semibold text-success tabular-nums">
                  {formatIdr(
                    typeof order.changeDueIdr === "number"
                      ? order.changeDueIdr
                      : Math.max(
                          0,
                          order.cashReceivedIdr - order.grandTotalIdr,
                        ),
                  )}
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          {order.status === "OPEN" && canAccessPos ? (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/kasir?editOrderId=${order.id}`}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Pencil className="size-4 shrink-0" aria-hidden="true" />
                <span>{t("orders.editInRegister")}</span>
              </Link>
              <Link
                href={`/kasir/pembayaran?orderId=${order.id}`}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <CreditCard className="size-4 shrink-0" aria-hidden="true" />
                <span>{t("orders.payNow")}</span>
              </Link>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outlined"
              size="md"
              onClick={handleShareWhatsApp}
              className="w-full border-[#16a34a]/35 text-[#15803d] hover:bg-[#f0fdf4]"
            >
              <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t("common.whatsappShare")}</span>
            </Button>
            <Button
              variant={order.status === "OPEN" ? "outlined" : "primary"}
              size="md"
              onClick={() => onReprint(order)}
              className="w-full"
            >
              <Printer className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {order.status === "OPEN"
                  ? t("orders.printUnpaidBill")
                  : t("orders.reprint")}
              </span>
            </Button>
          </div>

          {canVoidThisOrder && onRequestVoid ? (
            <Button
              variant="ghost"
              size="md"
              onClick={() => onRequestVoid(order)}
              className="w-full text-danger hover:bg-danger-bg hover:text-danger"
            >
              <Ban className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {order.status === "OPEN"
                  ? t("orders.voidOpenBill")
                  : t("orders.voidPaidOrder")}
              </span>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
