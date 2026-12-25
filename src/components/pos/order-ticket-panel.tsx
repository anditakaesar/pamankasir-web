"use client";

import {
  ArrowRight,
  BookmarkCheck,
  Check,
  Loader2,
  MessageCircle,
  NotebookPen,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useCart } from "@/components/pos/cart-provider";
import { TicketItemRow } from "@/components/pos/ticket-item-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr, generateUuidV4 } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { formatChargeChipLabel, formatChargeRowLabel } from "@/lib/pos/pricing";
import type {
  CartLine,
  OrderDetailDto,
  PosCharge,
  PosStoreInfo,
} from "@/lib/pos/types";
import {
  formatOrderForWhatsApp,
  shareViaWhatsApp,
} from "@/lib/pos/whatsapp-formatter";

export interface OrderTicketPanelProps {
  store: PosStoreInfo;
  onEditLine: (line: CartLine) => void;
  onDecrementLine: (line: CartLine) => void;
  onRequestClearCart: () => void;
  hideHeaderTitle?: boolean;
  hideHeaderBar?: boolean;
  layout?: "panel" | "mobile-screen";
  onAddMore?: () => void;
}

function parseDigits(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

export function OrderTicketPanel({
  store,
  onEditLine,
  onDecrementLine,
  onRequestClearCart,
  hideHeaderTitle = false,
  hideHeaderBar = false,
  layout = "panel",
  onAddMore,
}: OrderTicketPanelProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const {
    state,
    charges,
    breakdown,
    totalQty,
    incrementLine,
    setOrderType,
    setCustomerName,
    setOrderNote,
    setDiscountIdr,
    toggleCharge,
    setOpenChargeAmount,
    clearCart,
  } = useCart();

  const [isEditingDiscount, setIsEditingDiscount] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [openChargeEditorId, setOpenChargeEditorId] = useState<string | null>(
    null,
  );
  const [openChargeInput, setOpenChargeInput] = useState("");
  const [isSavingOpenBill, setIsSavingOpenBill] = useState(false);
  const customerInputRef = useRef<HTMLInputElement | null>(null);
  const openBillIdempotencyKeyRef = useRef<string | null>(null);

  const hasItems = state.items.length > 0;
  const isEditingOpenBill = Boolean(state.editingOrderId);

  const handleSaveOpenBill = async () => {
    if (!hasItems || isSavingOpenBill) return;

    const trimmedCustomer = state.customerName.trim();
    if (!trimmedCustomer) {
      showToast(t("pos.openBillCustomerRequired"), "error");
      customerInputRef.current?.focus();
      return;
    }

    setIsSavingOpenBill(true);

    try {
      const itemsPayload = state.items.map((line) => ({
        menuItemId: line.menuItemId,
        selectedOptionIds: line.selectedOptions.map((opt) => opt.optionId),
        itemNote: line.itemNote,
        qty: line.qty,
        weightGrams: line.pricingMode === "WEIGHT" ? line.weightGrams : null,
      }));

      let response: Response;
      if (state.editingOrderId) {
        response = await fetch(`/api/orders/${state.editingOrderId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderType: state.orderType,
            customerName: trimmedCustomer,
            note: state.orderNote.trim(),
            discountIdr: breakdown.discountIdr,
            expectedGrandTotalIdr: breakdown.grandTotalIdr,
            items: itemsPayload,
            appliedChargeIds: state.appliedChargeIds,
            openChargeAmounts: state.openChargeAmounts,
          }),
        });
      } else {
        if (!openBillIdempotencyKeyRef.current) {
          openBillIdempotencyKeyRef.current = generateUuidV4();
        }
        response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idempotencyKey: openBillIdempotencyKeyRef.current,
            status: "OPEN",
            orderType: state.orderType,
            customerName: trimmedCustomer,
            note: state.orderNote.trim(),
            discountIdr: breakdown.discountIdr,
            paymentMethod: null,
            cashReceivedIdr: null,
            expectedGrandTotalIdr: breakdown.grandTotalIdr,
            items: itemsPayload,
            appliedChargeIds: state.appliedChargeIds,
            openChargeAmounts: state.openChargeAmounts,
          }),
        });
      }

      const body = (await response.json().catch(() => null)) as
        | OrderDetailDto
        | { error?: string }
        | null;

      if (!response.ok) {
        if (response.status >= 400 && response.status < 500) {
          openBillIdempotencyKeyRef.current = null;
        }
        const message =
          body && "error" in body && typeof body.error === "string"
            ? body.error
            : t("pos.openBillSaveError");
        showToast(message, "error");
        return;
      }

      openBillIdempotencyKeyRef.current = null;
      const saved = body as OrderDetailDto;
      clearCart();
      showToast(
        isEditingOpenBill
          ? t("pos.openBillUpdated", {
              orderNumber: saved.orderNumber,
              customer: saved.customerName,
            })
          : t("pos.openBillSaved", {
              orderNumber: saved.orderNumber,
              customer: saved.customerName,
            }),
        "success",
      );
    } catch {
      showToast(t("common.networkError"), "error");
    } finally {
      setIsSavingOpenBill(false);
    }
  };

  const saveOpenBillButton = (
    <Button
      type="button"
      variant="tonal"
      size="lg"
      disabled={!hasItems || isSavingOpenBill}
      onClick={handleSaveOpenBill}
      title={
        isEditingOpenBill ? t("pos.updateOpenBill") : t("pos.saveOpenBill")
      }
      className="shrink-0 px-3.5"
    >
      {isSavingOpenBill ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <BookmarkCheck className="size-4 shrink-0" aria-hidden="true" />
      )}
      <span className="text-sm font-semibold">
        {isEditingOpenBill ? t("pos.updateOpenBillShort") : t("pos.saveOpenBillShort")}
      </span>
    </Button>
  );

  const editingBanner = isEditingOpenBill ? (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-cat-bakery-bg px-3 py-2 text-xs text-cat-bakery-fg">
      <span className="truncate font-semibold">
        {t("pos.editingOpenBillBanner", {
          orderNumber: state.editingOrderNumber ?? "",
        })}
      </span>
      <button
        type="button"
        onClick={clearCart}
        className="shrink-0 cursor-pointer rounded-md px-2 py-1 font-semibold underline hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-primary"
      >
        {t("pos.cancelEditOpenBill")}
      </button>
    </div>
  ) : null;

  const handleShareWhatsApp = async () => {
    if (!hasItems) return;
    const text = formatOrderForWhatsApp({
      store,
      isSettled: false,
      createdAt: new Date(),
      customerName: state.customerName,
      orderNote: state.orderNote,
      items: state.items.map((line) => ({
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
      subtotalIdr: breakdown.subtotalIdr,
      discountIdr: breakdown.discountIdr,
      appliedCharges: breakdown.appliedCharges,
      grandTotalIdr: breakdown.grandTotalIdr,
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

  const whatsappButton = (
    <button
      type="button"
      disabled={!hasItems}
      onClick={handleShareWhatsApp}
      aria-label={t("pos.shareWhatsappAria")}
      title={t("common.whatsappShare")}
      className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#16a34a] text-white transition-colors hover:bg-[#15803d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a] disabled:pointer-events-none disabled:bg-surface-tonal disabled:text-ink-muted"
    >
      <MessageCircle className="size-5" aria-hidden="true" />
    </button>
  );

  const handleOpenDiscount = () => {
    setDiscountInput(state.discountIdr > 0 ? String(state.discountIdr) : "");
    setIsEditingDiscount(true);
  };

  const handleApplyDiscount = () => {
    const parsed = parseDigits(discountInput);
    const clamped =
      breakdown.subtotalIdr > 0
        ? Math.min(parsed, breakdown.subtotalIdr)
        : parsed;
    setDiscountIdr(clamped);
    setIsEditingDiscount(false);
  };

  const handleClearDiscount = () => {
    setDiscountIdr(0);
    setDiscountInput("");
    setIsEditingDiscount(false);
  };

  const handleChargeChipClick = (charge: PosCharge) => {
    const isApplied = state.appliedChargeIds.includes(charge.id);

    if (charge.pricingType === "OPEN") {
      if (isApplied) {
        toggleCharge(charge);
        if (openChargeEditorId === charge.id) {
          setOpenChargeEditorId(null);
          setOpenChargeInput("");
        }
      } else {
        setOpenChargeEditorId(charge.id);
        setOpenChargeInput("");
      }
      return;
    }

    toggleCharge(charge);
  };

  const handleConfirmOpenCharge = (chargeId: string) => {
    const parsed = parseDigits(openChargeInput);
    setOpenChargeAmount(chargeId, parsed);
    setOpenChargeEditorId(null);
    setOpenChargeInput("");
  };

  const orderTypeToggle = (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        aria-pressed={state.orderType === "DINE_IN"}
        onClick={() => setOrderType("DINE_IN")}
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          state.orderType === "DINE_IN"
            ? "border-transparent bg-active-pill text-on-primary-container"
            : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
        )}
      >
        {state.orderType === "DINE_IN" ? (
          <Check className="size-4 shrink-0" aria-hidden="true" />
        ) : null}
        <span className="truncate">{t("common.dineIn")}</span>
      </button>

      <button
        type="button"
        aria-pressed={state.orderType === "TAKEAWAY"}
        onClick={() => setOrderType("TAKEAWAY")}
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          state.orderType === "TAKEAWAY"
            ? "border-transparent bg-active-pill text-on-primary-container"
            : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
        )}
      >
        {state.orderType === "TAKEAWAY" ? (
          <Check className="size-4 shrink-0" aria-hidden="true" />
        ) : null}
        <span className="truncate">{t("common.takeaway")}</span>
      </button>
    </div>
  );

  const customerNameInput = (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/20">
      <User className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
      <input
        ref={customerInputRef}
        type="text"
        value={state.customerName}
        maxLength={120}
        onChange={(e) => setCustomerName(e.target.value)}
        placeholder={t("pos.customerNamePlaceholder")}
        aria-label={t("pos.customerNameAria")}
        className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink-primary placeholder:text-ink-muted focus:outline-none md:text-sm"
      />
    </label>
  );

  const orderNoteInput = (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/20">
      <NotebookPen
        className="size-4 shrink-0 text-ink-muted"
        aria-hidden="true"
      />
      <input
        type="text"
        value={state.orderNote}
        maxLength={500}
        onChange={(e) => setOrderNote(e.target.value)}
        placeholder={t("pos.orderNotePlaceholder")}
        aria-label={t("pos.orderNoteAria")}
        className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink-primary placeholder:text-ink-muted focus:outline-none md:text-sm"
      />
    </label>
  );

  const discountEditor = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleApplyDiscount();
      }}
      className="flex items-center gap-2 rounded-xl border border-primary bg-surface-subtle px-3 py-1"
    >
      <span className="text-sm font-medium text-ink-secondary">Rp</span>
      <input
        type="text"
        inputMode="numeric"
        autoFocus
        value={discountInput}
        onChange={(e) => setDiscountInput(e.target.value.replace(/\D/g, ""))}
        placeholder="0"
        aria-label={t("pos.discountAmountAria")}
        className="min-h-10 min-w-0 flex-1 bg-transparent text-base font-semibold text-ink-primary tabular-nums focus:outline-none md:text-sm"
      />
      <button
        type="submit"
        className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
      >
        {t("common.save")}
      </button>
      <button
        type="button"
        onClick={handleClearDiscount}
        aria-label={t("pos.clearDiscountAria")}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </form>
  );

  const discountButton = (
    <button
      type="button"
      onClick={handleOpenDiscount}
      className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-3 text-sm transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-ink-secondary">
        <Tag className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <span className="truncate">{t("pos.discountOptional")}</span>
      </span>
      <span
        className={cn(
          "shrink-0 font-semibold tabular-nums",
          breakdown.discountIdr > 0 ? "text-danger" : "text-ink-primary",
        )}
      >
        {breakdown.discountIdr > 0
          ? `-${formatIdr(breakdown.discountIdr)}`
          : "Rp 0"}
      </span>
    </button>
  );

  const chargesSection =
    charges.length > 0 ? (
      <div className="flex flex-col gap-2">
        <div
          className="flex max-h-[108px] flex-wrap gap-1.5 overflow-y-auto pr-0.5"
          aria-label={t("pos.additionalCharges")}
        >
          {charges.map((charge) => {
            const isApplied = state.appliedChargeIds.includes(charge.id);
            const openAmount = state.openChargeAmounts[charge.id] ?? 0;
            const label = formatChargeChipLabel(charge, isApplied, openAmount);

            return (
              <Chip
                key={charge.id}
                selected={isApplied}
                onClick={() => handleChargeChipClick(charge)}
                className="min-h-11 px-3 text-xs font-semibold"
              >
                {label}
              </Chip>
            );
          })}
        </div>

        {openChargeEditorId ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleConfirmOpenCharge(openChargeEditorId);
            }}
            className="flex items-center gap-2 rounded-xl border border-primary bg-surface-subtle px-3 py-1"
          >
            <span className="text-xs font-medium text-ink-secondary">
              {charges.find((c) => c.id === openChargeEditorId)?.name ??
                t("pos.defaultChargeLabel")}
              :
            </span>
            <span className="text-sm font-medium text-ink-secondary">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={openChargeInput}
              onChange={(e) =>
                setOpenChargeInput(e.target.value.replace(/\D/g, ""))
              }
              placeholder="0"
              aria-label={t("pos.openChargeAmountAria")}
              className="min-h-10 min-w-0 flex-1 bg-transparent text-base font-semibold text-ink-primary tabular-nums focus:outline-none md:text-sm"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
            >
              {t("common.apply")}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenChargeEditorId(null);
                setOpenChargeInput("");
              }}
              aria-label={t("pos.openChargeCancelAria")}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </form>
        ) : null}
      </div>
    ) : null;

  const totalsCard = (
    <div className="flex flex-col gap-1.5 rounded-xl bg-canvas p-3 text-sm">
      <div className="flex items-center justify-between gap-2 text-ink-secondary">
        <span>{t("pos.subtotalLabel", { count: totalQty })}</span>
        <span className="font-medium text-ink-primary tabular-nums">
          {formatIdr(breakdown.subtotalIdr)}
        </span>
      </div>

      {breakdown.discountIdr > 0 ? (
        <div className="flex items-center justify-between gap-2 text-ink-secondary">
          <span>{t("pos.discountLabel")}</span>
          <span className="font-medium text-danger tabular-nums">
            -{formatIdr(breakdown.discountIdr)}
          </span>
        </div>
      ) : null}

      {breakdown.appliedCharges.map((chg) => (
        <div
          key={chg.chargeId}
          className="flex items-center justify-between gap-2 text-ink-secondary"
        >
          <span>{formatChargeRowLabel(chg)}</span>
          <span className="font-medium text-ink-primary tabular-nums">
            {formatIdr(chg.amountIdr)}
          </span>
        </div>
      ))}

      <div className="my-1 border-t border-border-subtle" />

      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-ink-primary">{t("pos.totalBill")}</span>
        <span className="text-base font-bold text-primary tabular-nums">
          {formatIdr(breakdown.grandTotalIdr)}
        </span>
      </div>
    </div>
  );

  if (layout === "mobile-screen") {
    return (
      <div className="flex h-full flex-col bg-surface">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {orderTypeToggle}

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                {t("pos.customerNameLabel")}
              </span>
              {customerNameInput}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                {t("pos.discountOptional")}
              </span>
              {isEditingDiscount ? discountEditor : discountButton}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                {t("pos.orderNoteLabel")}
              </span>
              {orderNoteInput}
            </div>
          </div>

          {charges.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                {t("pos.additionalCharges")}
              </span>
              {chargesSection}
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase tabular-nums">
                {t("pos.orderItemsHeading", { count: totalQty })}
              </span>
              {onAddMore ? (
                <button
                  type="button"
                  onClick={onAddMore}
                  className="-my-2 -mr-2 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-container/50 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>{t("pos.addMore")}</span>
                </button>
              ) : null}
            </div>

            {!hasItems ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-subtle px-4 py-8 text-center">
                <div className="flex size-11 items-center justify-center rounded-full bg-surface-tonal text-ink-muted">
                  <ShoppingBag className="size-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  {t("pos.emptyCartTitle")}
                </p>
                <p className="mt-1 text-xs/relaxed text-ink-secondary">
                  {t("pos.emptyCartDescMobile")}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {state.items.map((line) => (
                  <TicketItemRow
                    key={line.lineKey}
                    line={line}
                    onEdit={onEditLine}
                    onIncrement={(l) => incrementLine(l.lineKey)}
                    onDecrement={onDecrementLine}
                  />
                ))}
              </div>
            )}
          </div>

          {totalsCard}
        </div>

        <div className="shrink-0 border-t border-border-subtle bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2">
            {whatsappButton}
            {saveOpenBillButton}
            {hasItems ? (
              <Link
                href="/kasir/pembayaran"
                className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="truncate tabular-nums">
                  {t("pos.pay")} • {formatIdr(breakdown.grandTotalIdr)}
                </span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            ) : (
              <Button size="lg" disabled className="min-w-0 flex-1">
                <span>{t("pos.pay")} • Rp 0</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Top Section */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-border-subtle px-4 pt-4 pb-3.5">
        {!hideHeaderBar ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {!hideHeaderTitle ? (
                <h2 className="text-lg font-bold text-ink-primary">
                  {t("pos.ticketTitle")}
                </h2>
              ) : null}
              <Badge variant="primary" className="tabular-nums">
                {t("common.itemCount", { count: totalQty })}
              </Badge>
            </div>

            <button
              type="button"
              disabled={!hasItems}
              onClick={onRequestClearCart}
              aria-label={t("pos.clearCartAria")}
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:pointer-events-none disabled:opacity-40"
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Editing Open Bill Banner */}
        {editingBanner}

        {/* Order Type Toggle */}
        {orderTypeToggle}

        {/* Compact Customer & Note Inputs */}
        <div className="flex flex-col gap-2">
          {customerNameInput}
          {orderNoteInput}
        </div>
      </div>

      {/* Middle Scrollable Ticket Items */}
      <div className="flex min-h-[120px] flex-1 flex-col px-4 py-3">
        <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase tabular-nums">
            {t("pos.orderListHeading", { count: totalQty })}
          </span>
          {hasItems ? (
            <span className="text-xs text-ink-muted">
              {t("pos.tapToEditVariant")}
            </span>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          {!hasItems ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-subtle px-4 py-8 text-center">
              <div className="flex size-11 items-center justify-center rounded-full bg-surface-tonal text-ink-muted">
                <ShoppingBag className="size-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink-primary">
                {t("pos.emptyCartTitle")}
              </p>
              <p className="mt-1 text-xs/relaxed text-ink-secondary">
                {t("pos.emptyCartDescDesktop")}
              </p>
            </div>
          ) : (
            state.items.map((line) => (
              <TicketItemRow
                key={line.lineKey}
                line={line}
                onEdit={onEditLine}
                onIncrement={(l) => incrementLine(l.lineKey)}
                onDecrement={onDecrementLine}
              />
            ))
          )}
        </div>
      </div>

      {/* Bottom Sticky Footer */}
      <div className="flex shrink-0 flex-col gap-2.5 border-t border-border-subtle bg-surface px-4 pt-3 pb-4">
        {/* Compact Discount Editor */}
        {isEditingDiscount ? discountEditor : discountButton}

        {/* Additional Charge Toggle Chips */}
        {chargesSection}

        {/* Totals Summary Card */}
        {totalsCard}

        {/* Checkout CTA */}
        <div className="flex items-center gap-2">
          {whatsappButton}
          {saveOpenBillButton}
          {hasItems ? (
            <Link
              href="/kasir/pembayaran"
              className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="truncate tabular-nums">
                {t("pos.proceedPay")} • {formatIdr(breakdown.grandTotalIdr)}
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <Button size="lg" disabled className="min-w-0 flex-1">
              <span>{t("pos.proceedPay")} • Rp 0</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
