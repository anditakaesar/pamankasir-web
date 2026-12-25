"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { CategoryIcon } from "@/components/pos/category-icon";
import { cn, formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";
import type { CartLine } from "@/lib/pos/types";
import { formatMenuPrice, formatWeightGrams } from "@/lib/pos/weight";

export interface TicketItemRowProps {
  line: CartLine;
  onEdit: (line: CartLine) => void;
  onIncrement: (line: CartLine) => void;
  onDecrement: (line: CartLine) => void;
}

export function TicketItemRow({
  line,
  onEdit,
  onIncrement,
  onDecrement,
}: TicketItemRowProps) {
  const { t, language } = useI18n();
  const tone = getCategoryToneStyle(line.categoryColorTone);
  const isWeight =
    line.pricingMode === "WEIGHT" &&
    typeof line.weightGrams === "number" &&
    line.weightGrams > 0 &&
    line.weightUnit !== null;
  const lineTotalIdr = line.lineTotalIdr;

  const metaParts: string[] = [];
  if (isWeight && line.weightUnit && line.weightGrams) {
    metaParts.push(
      formatWeightGrams(line.weightGrams, line.weightUnit, language),
    );
  }
  if (line.variantSummary) metaParts.push(line.variantSummary);
  if (line.itemNote) metaParts.push(`"${line.itemNote}"`);
  metaParts.push(
    isWeight
      ? formatMenuPrice(line.unitPriceIdr, "WEIGHT", line.weightUnit)
      : formatIdr(line.unitPriceIdr),
  );

  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3 transition-colors hover:border-border-strong md:p-2.5">
      <button
        type="button"
        onClick={() => onEdit(line)}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div
          className={cn(
            "flex size-[42px] shrink-0 items-center justify-center overflow-hidden rounded-xl",
            tone.bgClass,
          )}
        >
          {line.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={line.imageUrl}
              alt={line.name}
              className="size-full object-cover"
            />
          ) : (
            <CategoryIcon
              iconKey={line.categoryIconKey}
              className={cn("size-[18px]", tone.fgClass)}
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink-primary">
            {line.name}
          </p>
          <p className="truncate text-xs text-ink-secondary">
            {metaParts.join(" • ")}
          </p>
          <p className="mt-0.5 text-sm font-bold text-primary tabular-nums">
            {formatIdr(lineTotalIdr)}
          </p>
        </div>
      </button>

      {isWeight ? (
        <button
          type="button"
          onClick={() => onDecrement(line)}
          aria-label={t("pos.decrementItemAria", { name: line.name })}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface-subtle text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      ) : (
        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-border-subtle bg-surface-subtle p-0.5">
          <button
            type="button"
            onClick={() => onDecrement(line)}
            aria-label={t("pos.decrementItemAria", { name: line.name })}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </button>

          <span
            className="min-w-6 text-center text-sm font-semibold text-ink-primary tabular-nums"
            aria-live="polite"
          >
            {line.qty}
          </span>

          <button
            type="button"
            onClick={() => onIncrement(line)}
            aria-label={t("pos.incrementItemAria", { name: line.name })}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg bg-active-pill text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
