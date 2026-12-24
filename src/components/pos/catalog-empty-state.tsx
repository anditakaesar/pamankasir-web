"use client";

import { SearchX, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface CatalogEmptyStateProps {
  mode: "no-results" | "empty-catalog";
  onResetFilters?: () => void;
}

export function CatalogEmptyState({
  mode,
  onResetFilters,
}: CatalogEmptyStateProps) {
  const { t } = useI18n();
  if (mode === "empty-catalog") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
          <UtensilsCrossed className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-ink-primary">
          {t("pos.emptyCatalogTitle")}
        </h2>
        <p className="mt-1 max-w-sm text-sm text-ink-secondary">
          {t("pos.emptyCatalogDesc")}
        </p>
        <Link
          href="/menu"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("pos.goToMenu")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
        <SearchX className="size-6" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-ink-primary">
        {t("pos.noResultsTitle")}
      </h2>
      <p className="mt-1 max-w-sm text-sm text-ink-secondary">
        {t("pos.noResultsDesc")}
      </p>
      {onResetFilters ? (
        <Button variant="outlined" className="mt-5" onClick={onResetFilters}>
          {t("common.resetFilter")}
        </Button>
      ) : null}
    </div>
  );
}
