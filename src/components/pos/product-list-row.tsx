"use client";

import { Minus, Plus } from "lucide-react";
import { CategoryIcon } from "@/components/pos/category-icon";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";
import type { PosMenuItem } from "@/lib/pos/types";
import { formatMenuPrice } from "@/lib/pos/weight";

export interface ProductListRowProps {
  item: PosMenuItem;
  qtyInCart: number;
  onSelect: (item: PosMenuItem) => void;
  onIncrement: (item: PosMenuItem) => void;
  onDecrement: (item: PosMenuItem) => void;
}

export function ProductListRow({
  item,
  qtyInCart,
  onSelect,
  onIncrement,
  onDecrement,
}: ProductListRowProps) {
  const { t, language } = useI18n();
  const isSelected = qtyInCart > 0;
  const hasVariants = item.variantGroups.length > 0;
  const isWeight = item.pricingMode === "WEIGHT";
  const tone = getCategoryToneStyle(item.categoryColorTone);

  return (
    <article
      className={cn(
        "flex min-h-[72px] items-center gap-2.5 rounded-2xl border px-2.5 py-2.5 transition-colors sm:gap-3 sm:px-3",
        isSelected
          ? "border-2 border-primary bg-primary-tint shadow-xs"
          : "border-border-subtle bg-surface hover:border-border-strong",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div
          className={cn(
            "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl",
            tone.bgClass,
          )}
        >
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt={item.name}
              className="size-full object-cover"
            />
          ) : (
            <CategoryIcon
              iconKey={item.categoryIconKey}
              className={cn(
                "size-6 transition-transform group-hover:scale-105",
                tone.fgClass,
              )}
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px]/tight font-semibold text-ink-primary">
            {item.name}
          </h3>
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-ink-secondary">
            <span className="shrink-0 text-[13px] font-bold text-primary tabular-nums sm:text-sm">
              {formatMenuPrice(item.priceIdr, item.pricingMode, item.weightUnit)}
            </span>
            <span aria-hidden="true" className="shrink-0 text-ink-muted">
              •
            </span>
            <span className="truncate">{item.categoryName}</span>
            {isWeight ? (
              <span className="hidden shrink-0 text-ink-muted sm:inline">
                • {language === "EN" ? "By weight" : "Timbangan"}
              </span>
            ) : hasVariants ? (
              <span className="hidden shrink-0 text-ink-muted sm:inline">
                • {t("pos.variantHint")}
              </span>
            ) : null}
          </p>
        </div>
      </button>

      {isSelected && !isWeight ? (
        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-primary/20 bg-surface p-0.5">
          <button
            type="button"
            onClick={() => onDecrement(item)}
            aria-label={t("pos.decrementItemAria", { name: item.name })}
            className="inline-flex h-11 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary sm:w-11"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>

          <span
            aria-label={t("pos.inCartAria", { count: qtyInCart })}
            aria-live="polite"
            className="min-w-6 text-center text-sm font-bold text-ink-primary tabular-nums"
          >
            {qtyInCart}
          </span>

          <button
            type="button"
            onClick={() => onIncrement(item)}
            aria-label={
              hasVariants
                ? t("pos.selectVariantAria", { name: item.name })
                : t("pos.incrementItemAria", { name: item.name })
            }
            className="inline-flex h-11 w-9 cursor-pointer items-center justify-center rounded-lg bg-active-pill text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary sm:w-11"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5">
          {isSelected && isWeight ? (
            <span
              aria-label={t("pos.inCartAria", { count: qtyInCart })}
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white tabular-nums"
            >
              {qtyInCart}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => onIncrement(item)}
            aria-label={
              hasVariants || isWeight
                ? t("pos.selectVariantAria", { name: item.name })
                : t("pos.incrementItemAria", { name: item.name })
            }
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-active-pill text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </article>
  );
}
