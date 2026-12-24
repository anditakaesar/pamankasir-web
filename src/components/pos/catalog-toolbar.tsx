"use client";

import { LayoutGrid, List } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { SearchInput } from "@/components/ui/search-input";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { PosCategory } from "@/lib/pos/types";

export type CatalogViewMode = "grid" | "list";

export interface CatalogToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  viewMode: CatalogViewMode;
  onViewModeChange: (mode: CatalogViewMode) => void;
  categories: PosCategory[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  filteredCount: number;
}

export function CatalogToolbar({
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  categories,
  selectedCategoryId,
  onSelectCategory,
  filteredCount,
}: CatalogToolbarProps) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <SearchInput
          value={searchQuery}
          onChange={onSearchChange}
          placeholder={t("pos.searchPlaceholder")}
          aria-label={t("pos.searchAria")}
          className="min-w-0 flex-1"
        />

        <div
          role="group"
          aria-label={t("pos.viewGroupAria")}
          className="inline-flex h-12 shrink-0 items-center rounded-full border border-border-subtle bg-surface p-0.5 md:h-[46px]"
        >
          <button
            type="button"
            aria-label={t("pos.viewGrid")}
            aria-pressed={viewMode === "grid"}
            onClick={() => onViewModeChange("grid")}
            className={cn(
              "inline-flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary md:size-10",
              viewMode === "grid"
                ? "bg-active-pill text-on-primary-container"
                : "text-ink-muted hover:text-ink-primary",
            )}
          >
            <LayoutGrid className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t("pos.viewList")}
            aria-pressed={viewMode === "list"}
            onClick={() => onViewModeChange("list")}
            className={cn(
              "inline-flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary md:size-10",
              viewMode === "list"
                ? "bg-active-pill text-on-primary-container"
                : "text-ink-muted hover:text-ink-primary",
            )}
          >
            <List className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div
          className="-mx-4 scrollbar-none flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:px-0"
          role="group"
          aria-label={t("pos.categoryFilterAria")}
        >
          <Chip
            selected={selectedCategoryId === "ALL"}
            onClick={() => onSelectCategory("ALL")}
          >
            {t("common.all")}
          </Chip>

          {categories.map((cat) => (
            <Chip
              key={cat.id}
              selected={selectedCategoryId === cat.id}
              onClick={() => onSelectCategory(cat.id)}
            >
              {cat.name}
            </Chip>
          ))}
        </div>

        <span className="hidden shrink-0 text-sm font-medium text-ink-secondary tabular-nums md:inline">
          {t("pos.activeMenuCount", { count: filteredCount })}
        </span>
      </div>
    </div>
  );
}
