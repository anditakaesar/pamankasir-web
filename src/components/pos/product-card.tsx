"use client";

import { Minus, Plus } from "lucide-react";
import { CategoryIcon } from "@/components/pos/category-icon";
import { cn, formatIdr } from "@/lib/format";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";
import type { PosMenuItem } from "@/lib/pos/types";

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
  const isSelected = qtyInCart > 0;
  const hasVariants = item.variantGroups.length > 0;
  const tone = getCategoryToneStyle(item.categoryColorTone);
  const categoryLabel = hasVariants
    ? `${item.categoryName} • Varian`
    : item.categoryName;

  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-surface p-3 transition-colors",
        isSelected
          ? "border-2 border-primary shadow-xs"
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
            "relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl",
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
                aria-label={`${qtyInCart} di keranjang`}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white tabular-nums shadow-xs"
              >
                {qtyInCart}
              </span>
            ) : null}
          </div>
        </div>

        <h3 className="mt-3 line-clamp-2 min-h-[2.5rem] text-[15px]/tight font-semibold text-ink-primary">
          {item.name}
        </h3>
      </button>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[15px] font-bold text-primary tabular-nums">
          {formatIdr(item.priceIdr)}
        </span>

        {isSelected ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDecrement(item)}
              aria-label={`Kurangi ${item.name}`}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface-subtle text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onIncrement(item)}
              aria-label={
                hasVariants
                  ? `Pilih varian ${item.name}`
                  : `Tambah ${item.name}`
              }
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-active-pill text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onIncrement(item)}
            aria-label={
              hasVariants ? `Pilih varian ${item.name}` : `Tambah ${item.name}`
            }
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-active-pill text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
