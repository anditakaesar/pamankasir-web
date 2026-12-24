"use client";

import { X } from "lucide-react";
import { useEffect, useId, type ReactNode } from "react";
import { cn } from "@/lib/format";

export interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  headerActions?: ReactNode;
  width?: "md" | "lg";
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

const widthClasses = {
  md: "sm:w-[420px]",
  lg: "sm:w-[460px]",
};

export function SlideOverDrawer({
  open,
  onClose,
  title,
  description,
  headerActions,
  width = "lg",
  children,
  footer,
  className,
}: SlideOverDrawerProps) {
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
    >
      <div
        className="fixed inset-0 bg-ink-primary/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          "relative z-10 flex h-full w-full flex-col border-l border-border-subtle bg-surface shadow-2xl",
          widthClasses[width],
          className,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-ink-primary">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-0.5 text-sm text-ink-secondary">
                {description}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel"
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {children}
        </div>

        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border-subtle bg-surface-subtle px-5 py-3">
            {footer}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
