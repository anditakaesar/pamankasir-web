"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface MobileTopBarProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
  actions?: ReactNode;
  className?: string;
}

export function MobileTopBar({
  title,
  subtitle,
  backHref,
  onBack,
  backLabel,
  actions,
  className,
}: MobileTopBarProps) {
  const { t } = useI18n();
  const resolvedBackLabel = backLabel ?? t("common.back");
  const hasBack = Boolean(backHref || onBack);

  return (
    <header
      className={cn(
        "shrink-0 border-b border-border-subtle bg-surface pt-safe md:hidden",
        className,
      )}
    >
      <div
        className={cn(
          "flex min-h-14 items-center gap-2 py-2",
          hasBack ? "pr-4 pl-2" : "px-4",
        )}
      >
        {backHref ? (
          <Link
            href={backHref}
            aria-label={resolvedBackLabel}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
        ) : onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={resolvedBackLabel}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-primary transition-colors hover:bg-surface-tonal focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
        ) : null}

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg/tight font-bold text-ink-primary">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 truncate text-xs font-medium text-ink-secondary">
              {subtitle}
            </p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        ) : null}
      </div>
    </header>
  );
}
