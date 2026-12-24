"use client";

import { ChevronRight, LogOut, Percent, Printer, Store } from "lucide-react";
import Link from "next/link";
import { logoutAction } from "@/lib/actions/auth-actions";
import { getStoreInitials } from "@/lib/format";
import { APP_VERSION_LABEL } from "@/lib/version";

export interface SettingsHubProps {
  storeName: string;
  storeAddress: string;
  activeChargesCount: number;
  email: string;
}

export function SettingsHub({
  storeName,
  storeAddress,
  activeChargesCount,
  email,
}: SettingsHubProps) {
  const initials = getStoreInitials(storeName);
  const storeSubtitle = storeAddress.trim()
    ? `${storeName} • ${storeAddress.trim()}`
    : storeName;

  const items = [
    {
      href: "/pengaturan/profil-toko",
      title: "Profil Toko",
      subtitle: storeSubtitle,
      icon: Store,
      iconClass: "bg-active-pill text-primary",
    },
    {
      href: "/pengaturan/biaya-tambahan",
      title: "Biaya Tambahan",
      subtitle: `${activeChargesCount} aturan dikonfigurasi`,
      icon: Percent,
      iconClass: "bg-cat-bakery-bg text-cat-bakery-fg",
    },
    {
      href: "/pengaturan/printer",
      title: "Printer Thermal (58mm)",
      subtitle: "Cetak Browser aktif",
      icon: Printer,
      iconClass: "bg-surface-tonal text-ink-secondary",
    },
  ];

  return (
    <div className="flex min-h-full flex-col bg-canvas md:hidden">
      <header className="shrink-0 border-b border-border-subtle bg-surface px-4 pt-4 pb-3.5">
        <h1 className="text-xl font-bold tracking-tight text-ink-primary">
          Pengaturan
        </h1>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Konfigurasi toko &amp; POS
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Phase 1 Settings Menu */}
        <nav
          aria-label="Daftar pengaturan"
          className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface"
        >
          {items.map(({ href, title, subtitle, icon: Icon, iconClass }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-16 items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            >
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-primary">
                  {title}
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-secondary">
                  {subtitle}
                </p>
              </div>

              <ChevronRight
                className="size-5 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
            </Link>
          ))}
        </nav>

        {/* Active Account Strip */}
        <div className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-container text-sm font-bold text-on-primary-container">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-primary">
              {storeName} • Paman Kasir {APP_VERSION_LABEL}
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-secondary">
              {email ? `${email} • Sesi aktif` : "Sesi aktif"}
            </p>
          </div>
        </div>

        {/* Logout Action */}
        <form action={logoutAction} className="mt-auto pt-2">
          <button
            type="submit"
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-surface px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
          >
            <LogOut className="size-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
