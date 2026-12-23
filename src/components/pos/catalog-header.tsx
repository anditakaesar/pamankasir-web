"use client";

import { useSyncExternalStore } from "react";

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
}

export function CatalogHeader({ storeName }: CatalogHeaderProps) {
  const currentTime = useSyncExternalStore(
    subscribeClock,
    formatCurrentWibTime,
    () => "",
  );

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-tight text-ink-primary">
          {storeName}
        </h1>
        <p className="mt-0.5 text-sm font-medium text-ink-secondary">
          Kasir #01 • Menu Aktif
        </p>
      </div>

      <div
        className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-border-subtle bg-surface px-3.5 py-1.5 text-sm font-medium text-ink-primary shadow-xs"
        aria-live="off"
      >
        <span
          className="size-2.5 shrink-0 rounded-full bg-success"
          aria-hidden="true"
        />
        <span className="tabular-nums">
          Kasir Aktif •{" "}
          {currentTime ? `${currentTime.replace(".", ":")} WIB` : "--:-- WIB"}
        </span>
      </div>
    </header>
  );
}
