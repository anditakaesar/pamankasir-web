"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/format";

export type ButtonVariant =
  "primary" | "outlined" | "tonal" | "destructive" | "ghost" | "icon";

export type ButtonSize = "md" | "lg" | "icon";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white hover:bg-primary-hover focus-visible:outline-primary",
  outlined:
    "border border-border-strong bg-surface text-ink-primary hover:bg-surface-subtle focus-visible:outline-primary",
  tonal:
    "bg-active-pill text-on-primary-container hover:bg-primary-container focus-visible:outline-primary",
  destructive:
    "bg-danger text-white hover:bg-danger/90 focus-visible:outline-danger",
  ghost:
    "bg-transparent text-ink-secondary hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-primary",
  icon: "bg-transparent text-ink-secondary hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-primary",
};

const sizeClasses: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 text-sm font-medium",
  lg: "min-h-12 px-5 text-base font-semibold",
  icon: "size-11 p-0",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = "primary", size = "md", type = "button", ...props },
    ref,
  ) => {
    const resolvedSize = variant === "icon" ? "icon" : size;
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[resolvedSize],
          className,
        )}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";
