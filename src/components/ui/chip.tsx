"use client";

import { Check } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/format";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  showCheck?: boolean;
}

export function Chip({
  selected = false,
  showCheck = true,
  className,
  children,
  type = "button",
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50",
        selected
          ? "border-transparent bg-active-pill text-on-primary-container"
          : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:bg-surface-subtle hover:text-ink-primary",
        className,
      )}
      {...props}
    >
      {selected && showCheck ? (
        <Check className="size-4 shrink-0" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
