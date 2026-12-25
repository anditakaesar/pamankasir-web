"use client";

import { Minus, Plus } from "lucide-react";
import { CategoryIcon } from "@/components/pos/category-icon";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";
import type { PosMenuItem } from "@/lib/pos/types";
import { formatMenuPrice } from "@/lib/pos/weight";

export interface ProductCardProps {
  item: PosMenuItem;
  qtyInCart: number;
  onSelect: (item: PosMenuItem) => void;
  onIncrement: (item: PosMenuItem) => void;
  onDecrement: (item: PosMenuItem) => void;
}

export function ProductCard({
  item,
  qtyInCart,
  onSelect,
  onIncrement,
  onDecrement,
}: ProductCardProps) {
  const { t, language } = useI18n();
  const isSelected = qtyInCart > 0;
  const hasVariants = item.variantGroups.length > 0;
  const isWeight = item.pricingMode === "WEIGHT";
  const tone = getCategoryToneStyle(item.categoryColorTone);
  const categoryLabel = isWeight
    ? `${item.categoryName} • ${language === "EN" ? "Weight" : "Timbangan"}`
    : hasVariants
      ? `${item.categoryName} • ${t("pos.variantShort")}`
      : item.categoryName;

  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-surface p-2.5 transition-colors md:p-3",
        isSelected
          ? "border-2 border-primary bg-primary-tint shadow-xs"
          : "border-border-subtle hover:border-border-strong",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="group flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div
          className={cn(
            "relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl md:aspect-auto md:h-24",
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
                "size-8 transition-transform group-hover:scale-105",
                tone.fgClass,
              )}
            />
          )}

          <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
            <span className="truncate rounded-full bg-surface/95 px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary shadow-xs backdrop-blur-xs">
              {categoryLabel}
            </span>

            {isSelected ? (
              <span
                aria-label={t("pos.inCartAria", { count: qtyInCart })}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white tabular-nums shadow-xs"
              >
                {qtyInCart}
              </span>
            ) : null}
          </div>
        </div>

        <h3 className="mt-2.5 line-clamp-2 min-h-[2.25rem] text-sm/tight font-semibold text-ink-primary md:mt-3 md:min-h-[2.5rem] md:text-[15px]/tight">
          {item.name}
        </h3>
      </button>

      <div className="mt-2 flex items-center justify-between gap-1 md:gap-2">
        <span className="truncate text-[13px] font-bold text-primary tabular-nums md:text-[15px]">
          {formatMenuPrice(item.priceIdr, item.pricingMode, item.weightUnit)}
        </span>

        {isSelected && !isWeight ? (
          <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
            <button
              type="button"
              onClick={() => onDecrement(item)}
              aria-label={t("pos.decrementItemAria", { name: item.name })}
              className="group -m-1.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-xl focus-visible:outline-none md:m-0"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-subtle text-ink-primary transition-colors group-hover:bg-surface-tonal group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary md:size-11 md:rounded-xl">
                <Minus className="size-4" aria-hidden="true" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onIncrement(item)}
              aria-label={
                hasVariants
                  ? t("pos.selectVariantAria", { name: item.name })
                  : t("pos.incrementItemAria", { name: item.name })
              }
              className="group -m-1.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-xl focus-visible:outline-none md:m-0"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-active-pill text-on-primary-container transition-colors group-hover:bg-primary-container group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary md:size-11 md:rounded-xl">
                <Plus className="size-4" aria-hidden="true" />
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onIncrement(item)}
            aria-label={
              hasVariants
                ? t("pos.selectVariantAria", { name: item.name })
                : t("pos.incrementItemAria", { name: item.name })
            }
            className="group -m-1.5 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl focus-visible:outline-none md:m-0"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-active-pill text-on-primary-container transition-colors group-hover:bg-primary-container group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary md:size-11 md:rounded-xl">
              <Plus className="size-4 md:size-5" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
