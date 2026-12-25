"use client";

import { ArrowLeft, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  focusInitialOverlayElement,
  isTopOverlay,
  popOverlay,
  pushOverlay,
  trapFocusInContainer,
} from "./overlay-stack";

export interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  titleBadge?: ReactNode;
  description?: string;
  headerActions?: ReactNode;
  width?: "md" | "440" | "lg";
  mobileVariant?: "fullscreen" | "sheet";
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  footerClassName?: string;
}

const widthClasses = {
  md: "md:w-[420px]",
  "440": "md:w-[440px]",
  lg: "md:w-[460px]",
};

export function SlideOverDrawer({
  open,
  onClose,
  title,
  titleBadge,
  description,
  headerActions,
  width = "lg",
  mobileVariant = "fullscreen",
  children,
  footer,
  className,
  bodyClassName,
  footerClassName,
}: SlideOverDrawerProps) {
  const { t } = useI18n();
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const overlayId = Symbol("drawer");
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    pushOverlay(overlayId);
    focusInitialOverlayElement(panelRef.current);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopOverlay(overlayId)) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.key === "Tab") {
        trapFocusInContainer(e, panelRef.current);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      popOverlay(overlayId);
      window.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const isSheet = mobileVariant === "sheet";

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex",
        isSheet
          ? "items-end justify-center md:items-stretch md:justify-end"
          : "justify-end",
      )}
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
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          "relative z-10 flex w-full flex-col overflow-hidden bg-surface focus:outline-none",
          isSheet
            ? "max-h-[92dvh] rounded-t-3xl border-t border-border-subtle shadow-2xl md:h-full md:max-h-none md:rounded-none md:border-t-0 md:border-l"
            : "h-dvh border-0 shadow-none md:h-full md:border-l md:border-border-subtle md:shadow-2xl",
          widthClasses[width],
          className,
        )}
      >
        {isSheet ? (
          <div
            className="flex shrink-0 justify-center pt-2.5 pb-1 md:hidden"
            aria-hidden="true"
          >
            <div className="h-1 w-10 rounded-full bg-border-strong" />
          </div>
        ) : null}

        <div
          className={cn(
            "flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle py-4 md:items-start md:gap-4 md:px-5 md:pt-4",
            isSheet
              ? "px-5"
              : "pt-[max(1rem,env(safe-area-inset-top))] pr-4 pl-2 md:pl-5",
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 md:block">
            {!isSheet ? (
              <button
                type="button"
                onClick={onClose}
                aria-label={t("common.back")}
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-primary md:hidden"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </button>
            ) : null}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  id={titleId}
                  className="truncate text-lg font-semibold text-ink-primary"
                >
                  {title}
                </h2>
                {titleBadge}
              </div>
              {description ? (
                <p
                  id={descId}
                  className="mt-0.5 truncate text-sm text-ink-secondary"
                >
                  {description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.closePanel")}
              className={cn(
                "size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary",
                isSheet ? "inline-flex" : "hidden md:inline-flex",
              )}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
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
              "flex shrink-0 items-center justify-end gap-2 border-t border-border-subtle bg-surface-subtle px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3",
              footerClassName,
            )}
          >
            {footer}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
