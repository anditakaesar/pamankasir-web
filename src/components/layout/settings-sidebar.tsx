"use client";

import { FileText, MessageCircle, Percent, Printer, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";
import { APP_VERSION_LABEL } from "@/lib/version";

const SETTINGS_ITEMS = [
  {
    href: "/pengaturan/profil-toko",
    label: "Profil Toko",
    icon: Store,
  },
  {
    href: "/pengaturan/biaya-tambahan",
    label: "Biaya Tambahan",
    icon: Percent,
  },
  {
    href: "/pengaturan/printer",
    label: "Printer 58mm",
    icon: Printer,
  },
  {
    href: "/pengaturan/whatsapp",
    label: "Template WhatsApp",
    icon: MessageCircle,
  },
  {
    href: "/pengaturan/bahasa-legal",
    label: "Bahasa & Legal",
    icon: FileText,
  },
];

export function SettingsSidebar({ storeName }: { storeName: string }) {
  const pathname = usePathname();

  return (
    <>
      {/* Tablet Portrait (< lg): horizontal scrollable tab strip */}
      <nav
        aria-label="Menu pengaturan"
        className="hidden shrink-0 flex-col gap-2 border-b border-border-subtle bg-surface px-4 py-3 md:flex lg:hidden"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-base font-bold text-ink-primary">Pengaturan</h1>
          <span className="text-xs text-ink-muted">
            {storeName} • {APP_VERSION_LABEL}
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {SETTINGS_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  isActive
                    ? "bg-active-pill text-on-primary-container"
                    : "bg-surface-tonal text-ink-secondary hover:bg-border-subtle hover:text-ink-primary",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Landscape & Desktop (lg+): 240px left vertical sidebar */}
      <aside
        aria-label="Menu pengaturan"
        className="hidden h-full w-[240px] shrink-0 flex-col justify-between border-r border-border-subtle bg-surface p-4 lg:flex"
      >
        <div className="flex flex-col gap-4">
          <div className="px-2">
            <h1 className="text-lg font-bold text-ink-primary">Pengaturan</h1>
            <p className="text-xs text-ink-muted">Konfigurasi toko &amp; POS</p>
          </div>

          <nav className="flex flex-col gap-1">
            {SETTINGS_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    isActive
                      ? "bg-active-pill text-on-primary-container"
                      : "text-ink-secondary hover:bg-surface-tonal hover:text-ink-primary",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border-subtle px-2 pt-3 text-xs text-ink-muted">
          <p className="font-semibold text-ink-secondary">
            Paman Kasir {APP_VERSION_LABEL}
          </p>
          <p className="mt-0.5 truncate">{storeName} • Lisensi AGPLv3</p>
        </div>
      </aside>
    </>
  );
}
