"use client";

import { X } from "lucide-react";
import { useEffect, useId, type ReactNode } from "react";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  headerContent?: ReactNode;
  mobileSheet?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  headerContent,
  mobileSheet = false,
  children,
  footer,
  className,
  bodyClassName,
  footerClassName,
}: ModalProps) {
  const { t } = useI18n();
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
      className={cn(
        "fixed inset-0 z-50 flex",
        mobileSheet
          ? "items-end justify-center p-0 md:items-center md:p-4"
          : "items-center justify-center p-4",
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descId : undefined}
    >
      <div
        className="fixed inset-0 bg-ink-primary/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          "relative z-10 flex w-full max-w-lg flex-col overflow-hidden border border-border-subtle bg-surface shadow-xl",
          mobileSheet
            ? "max-h-[92dvh] rounded-t-3xl border-b-0 md:max-h-[90dvh] md:rounded-2xl md:border-b"
            : "max-h-[90dvh] rounded-2xl",
          className,
        )}
      >
        {mobileSheet ? (
          <div
            className="flex shrink-0 justify-center pt-2.5 pb-1 md:hidden"
            aria-hidden="true"
          >
            <div className="h-1 w-10 rounded-full bg-border-strong" />
          </div>
        ) : null}

        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
          {headerContent ? (
            <div className="min-w-0 flex-1">{headerContent}</div>
          ) : (
            <div className="min-w-0">
              {title ? (
                <h2
                  id={titleId}
                  className="text-lg font-semibold text-ink-primary"
                >
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p id={descId} className="mt-0.5 text-sm text-ink-secondary">
                  {description}
                </p>
              ) : null}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.closeDialog")}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto px-5 py-4",
            bodyClassName,
          )}
        >
          {children}
        </div>

        {footer ? (
          <div
            className={cn(
              "flex shrink-0 items-center justify-end gap-2 border-t border-border-subtle bg-surface-subtle px-5 py-3",
              mobileSheet &&
                "pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3",
              footerClassName,
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
