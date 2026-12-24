"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/i18n-provider";

const wibTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatCurrentWibTime(): string {
  return wibTimeFormatter.format(new Date()).replace(":", ".");
}

function subscribeClock(onStoreChange: () => void): () => void {
  const interval = window.setInterval(onStoreChange, 30_000);
  return () => window.clearInterval(interval);
}

export interface CatalogHeaderProps {
  storeName: string;
  totalQty: number;
}

export function CatalogHeader({ storeName, totalQty }: CatalogHeaderProps) {
  const { t, language } = useI18n();
  const currentTime = useSyncExternalStore(
    subscribeClock,
    formatCurrentWibTime,
    () => "",
  );

  return (
    <header className="flex items-center justify-between gap-3 md:flex-wrap">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-bold tracking-tight text-ink-primary md:text-2xl">
          {storeName}
        </h1>
        <p className="mt-0.5 text-sm font-medium text-ink-secondary">
          {t("pos.headerSubtitle")}
        </p>
      </div>

      <span
        className="inline-flex shrink-0 items-center rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-container tabular-nums md:hidden"
        aria-live="polite"
      >
        {t("common.itemCount", { count: totalQty })}
      </span>

      <div
        className="hidden min-h-10 shrink-0 items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 py-1.5 text-sm font-medium text-ink-primary shadow-xs md:inline-flex"
        aria-live="off"
      >
        <span
          className="size-2.5 shrink-0 rounded-full bg-success"
          aria-hidden="true"
        />
        <span className="tabular-nums">
          {language === "EN" ? "Register Active" : "Kasir Aktif"} •{" "}
          {currentTime ? `${currentTime.replace(".", ":")} WIB` : "--:-- WIB"}
        </span>
      </div>
    </header>
  );
}
