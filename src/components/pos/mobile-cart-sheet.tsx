"use client";

import { ArrowRight, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/pos/cart-provider";
import { TicketItemRow } from "@/components/pos/ticket-item-row";
import { Modal } from "@/components/ui/modal";
import { formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { CartLine } from "@/lib/pos/types";

export interface MobileCartSheetProps {
  open: boolean;
  onClose: () => void;
  onEditLine: (line: CartLine) => void;
  onDecrementLine: (line: CartLine) => void;
  onRequestClearCart: () => void;
  onProceedToDetail: () => void;
}

export function MobileCartSheet({
  open,
  onClose,
  onEditLine,
  onDecrementLine,
  onRequestClearCart,
  onProceedToDetail,
}: MobileCartSheetProps) {
  const { t } = useI18n();
  const { state, breakdown, totalQty, incrementLine } = useCart();
  const hasItems = state.items.length > 0;

  const headerContent = (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <h2 className="truncate text-base font-bold text-ink-primary">
          {t("pos.cartSheetTitle")}
        </h2>
        <p className="mt-0.5 truncate text-xs font-medium text-ink-secondary tabular-nums">
          {t("common.itemCount", { count: totalQty })} • Subtotal{" "}
          {formatIdr(breakdown.subtotalIdr)}
        </p>
      </div>

      <button
        type="button"
        disabled={!hasItems}
        onClick={onRequestClearCart}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl px-3 text-sm font-semibold text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger disabled:pointer-events-none disabled:opacity-40"
      >
        {t("common.delete")}
      </button>
    </div>
  );

  const footer = (
    <button
      type="button"
      disabled={!hasItems}
      onClick={onProceedToDetail}
      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-primary px-4 text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50"
    >
      <span className="truncate text-sm font-semibold tabular-nums">
        {t("pos.orderDetailSummary", { count: totalQty })}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 border-l border-white/25 pl-3 text-sm font-bold tabular-nums">
        {formatIdr(breakdown.grandTotalIdr)}
        <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
      </span>
    </button>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      mobileSheet
      ariaLabel={t("pos.ticketTitle")}
      headerContent={headerContent}
      footer={footer}
      className="md:hidden"
      bodyClassName="px-4 py-3"
    >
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
    </Modal>
  );
}
