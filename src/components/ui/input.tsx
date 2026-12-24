"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/format";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leadingIcon?: ReactNode;
  prefix?: string;
  trailingSlot?: ReactNode;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      error,
      hint,
      leadingIcon,
      prefix,
      trailingSlot,
      className,
      containerClassName,
      ...props
    },
    ref,
  ) => {
    const errorId = id && error ? `${id}-error` : undefined;
    const hintId = id && hint && !error ? `${id}-hint` : undefined;

    return (
      <div className={cn("flex flex-col gap-1.5", containerClassName)}>
        {label ? (
          <label htmlFor={id} className="text-sm font-medium text-ink-primary">
            {label}
          </label>
        ) : null}

        <div
          className={cn(
            "flex min-h-11 items-center gap-2 rounded-xl border bg-surface px-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
            error
              ? "border-danger focus-within:border-danger focus-within:ring-danger/20"
              : "border-border-strong",
            props.disabled && "cursor-not-allowed bg-surface-tonal opacity-60",
          )}
        >
          {leadingIcon ? (
            <span className="shrink-0 text-ink-muted" aria-hidden="true">
              {leadingIcon}
            </span>
          ) : null}

          {prefix ? (
            <span className="shrink-0 text-sm font-medium text-ink-secondary">
              {prefix}
            </span>
          ) : null}

          <input
            ref={ref}
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId ?? hintId}
            className={cn(
              "min-h-11 w-full bg-transparent text-base text-ink-primary placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed md:text-sm",
              className,
            )}
            {...props}
          />

          {trailingSlot ? (
            <span className="shrink-0">{trailingSlot}</span>
          ) : null}
        </div>

        {error ? (
          <p id={errorId} className="text-xs font-medium text-danger">
            {error}
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-ink-muted">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = "Input";
