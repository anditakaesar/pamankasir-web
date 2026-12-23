"use client";

import { cn } from "@/lib/format";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  id,
  "aria-label": ariaLabel,
  className,
}: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "inline-flex min-h-11 min-w-[52px] cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      <span
        className={cn(
          "relative flex h-[30px] w-[52px] items-center rounded-full border-2 p-0.5 transition-colors",
          checked
            ? "border-primary bg-primary"
            : "border-border-strong bg-surface-tonal",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full shadow-xs transition-transform",
            checked
              ? "translate-x-[22px] bg-white"
              : "translate-x-0 bg-ink-muted",
          )}
        />
      </span>
    </button>
  );
}
