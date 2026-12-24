"use client";

import { ArrowRight } from "lucide-react";
import { formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface PortraitStickyCartBarProps {
  totalQty: number;
  summaryText: string;
  grandTotalIdr: number;
  onRequestClearCart: () => void;
  onOpenDrawer: () => void;
}

export function PortraitStickyCartBar({
  totalQty,
  summaryText,
  grandTotalIdr,
  onRequestClearCart,
  onOpenDrawer,
}: PortraitStickyCartBarProps) {
  const { t } = useI18n();

  if (totalQty === 0) return null;

  return (
    <div className="hidden flex-col gap-1.5 md:flex lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-xs font-medium text-ink-secondary">
          {summaryText}
        </p>
        <button
          type="button"
          onClick={onRequestClearCart}
          className="-my-2 -mr-2 inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg px-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger"
        >
          {t("common.delete")}
        </button>
      </div>

      <button
        type="button"
        onClick={onOpenDrawer}
        className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-full bg-primary px-6 text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="truncate text-sm font-semibold tabular-nums">
          {t("pos.orderDetailSummary", { count: totalQty })}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold tabular-nums">
          {formatIdr(grandTotalIdr)}
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
