"use client";

import { Chip } from "@/components/ui/chip";
import { SearchInput } from "@/components/ui/search-input";
import type { PosCategory } from "@/lib/pos/types";

export interface CatalogToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categories: PosCategory[];
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  filteredCount: number;
}

export function CatalogToolbar({
  searchQuery,
  onSearchChange,
  categories,
  selectedCategoryId,
  onSelectCategory,
  filteredCount,
}: CatalogToolbarProps) {
  return (
    <div className="flex flex-col gap-3">
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        placeholder="Cari menu aktif..."
        aria-label="Cari menu aktif"
      />

      <div className="flex items-center justify-between gap-3">
        <div
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Filter kategori menu"
        >
          <Chip
            selected={selectedCategoryId === "ALL"}
            onClick={() => onSelectCategory("ALL")}
          >
            Semua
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

        <span className="shrink-0 text-sm font-medium text-ink-secondary tabular-nums">
          {filteredCount} menu aktif
        </span>
      </div>
    </div>
  );
}
