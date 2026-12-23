"use client";

import { SearchX, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export interface CatalogEmptyStateProps {
  mode: "no-results" | "empty-catalog";
  onResetFilters?: () => void;
}

export function CatalogEmptyState({
  mode,
  onResetFilters,
}: CatalogEmptyStateProps) {
  if (mode === "empty-catalog") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
          <UtensilsCrossed className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-ink-primary">
          Belum ada menu aktif
        </h2>
        <p className="mt-1 max-w-sm text-sm text-ink-secondary">
          Tambahkan atau aktifkan produk terlebih dahulu di halaman Menu agar
          muncul di layar kasir.
        </p>
        <Link
          href="/menu"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Kelola Menu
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
        Menu tidak ditemukan
      </h2>
      <p className="mt-1 max-w-sm text-sm text-ink-secondary">
        Tidak ada menu aktif yang sesuai dengan pencarian atau filter kategori
        saat ini.
      </p>
      {onResetFilters ? (
        <Button variant="outlined" className="mt-5" onClick={onResetFilters}>
          Reset Pencarian
        </Button>
      ) : null}
    </div>
  );
}
