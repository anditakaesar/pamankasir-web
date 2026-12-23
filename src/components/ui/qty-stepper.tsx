"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/format";

export interface QtyStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
}

export function QtyStepper({
  value,
  onChange,
  min = 0,
  max = 999,
  size = "md",
  disabled = false,
  className,
}: QtyStepperProps) {
  const buttonClass = size === "sm" ? "size-9" : "size-11";
  const textClass = size === "sm" ? "min-w-7 text-sm" : "min-w-8 text-base";

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-xl border border-border-subtle bg-surface p-0.5",
        disabled && "opacity-50",
        className,
      )}
    >
      <button
        type="button"
        disabled={disabled || value <= min}
        aria-label="Kurangi jumlah"
        onClick={() => onChange(Math.max(min, value - 1))}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center rounded-lg text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40",
          buttonClass,
        )}
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>

      <span
        className={cn(
          "px-1 text-center font-semibold text-ink-primary tabular-nums",
          textClass,
        )}
        aria-live="polite"
      >
        {value}
      </span>

      <button
        type="button"
        disabled={disabled || value >= max}
        aria-label="Tambah jumlah"
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center rounded-lg bg-active-pill text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40",
          buttonClass,
        )}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
