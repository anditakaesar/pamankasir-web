import type { ReactNode } from "react";
import { cn } from "@/lib/format";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "primary"
  | "neutral";

const variantClasses: Record<BadgeVariant, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-cat-bakery-bg text-cat-bakery-fg",
  danger: "bg-danger-bg text-danger",
  primary: "bg-active-pill text-on-primary-container",
  neutral: "bg-surface-tonal text-ink-secondary",
};

export interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

export function Badge({
  variant = "neutral",
  className,
  children,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
