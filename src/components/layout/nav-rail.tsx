"use client";

import {
  LayoutGrid,
  LogOut,
  ReceiptText,
  Settings,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/lib/actions/auth-actions";
import { cn, getStoreInitials } from "@/lib/format";

const NAV_ITEMS = [
  {
    href: "/kasir",
    label: "Kasir",
    matchPrefix: "/kasir",
    icon: LayoutGrid,
  },
  {
    href: "/pesanan",
    label: "Pesanan",
    matchPrefix: "/pesanan",
    icon: ReceiptText,
  },
  {
    href: "/menu",
    label: "Menu",
    matchPrefix: "/menu",
    icon: UtensilsCrossed,
  },
  {
    href: "/pengaturan/profil-toko",
    label: "Pengaturan",
    matchPrefix: "/pengaturan",
    icon: Settings,
  },
];

export function NavRail({ storeName }: { storeName: string }) {
  const pathname = usePathname();
  const initials = getStoreInitials(storeName);

  return (
    <aside
      aria-label="Navigasi utama"
      className="flex h-dvh w-[88px] shrink-0 flex-col items-center justify-between border-r border-border-subtle bg-surface px-2 py-4"
    >
      {/* Top Brand Mark */}
      <Link
        href="/kasir"
        className="flex flex-col items-center gap-1.5 rounded-xl p-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div className="flex size-11 items-center justify-center rounded-2xl bg-primary text-white shadow-xs">
          <Store className="size-5" aria-hidden="true" />
        </div>
        <span className="text-[11px]/tight font-bold text-ink-primary">
          Paman
          <br />
          Kasir
        </span>
      </Link>

      {/* Center Nav Items */}
      <nav className="flex w-full flex-col items-center gap-2">
        {NAV_ITEMS.map(({ href, label, matchPrefix, icon: Icon }) => {
          const isActive =
            pathname === matchPrefix || pathname.startsWith(`${matchPrefix}/`);

          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className="group flex min-h-11 w-full flex-col items-center gap-1 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span
                className={cn(
                  "flex h-9 w-14 items-center justify-center rounded-full transition-colors",
                  isActive
                    ? "bg-active-pill text-on-primary-container"
                    : "text-ink-secondary group-hover:bg-surface-tonal group-hover:text-ink-primary",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  "text-[11px]/tight",
                  isActive
                    ? "font-semibold text-on-primary-container"
                    : "font-medium text-ink-secondary group-hover:text-ink-primary",
                )}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Store Avatar & Logout */}
      <div className="flex w-full flex-col items-center gap-3">
        <div
          title={storeName}
          aria-label={`Toko aktif: ${storeName}`}
          className="flex size-10 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-on-primary-container"
        >
          {initials}
        </div>

        <form action={logoutAction} className="w-full">
          <button
            type="submit"
            className="flex min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-ink-secondary transition-colors hover:bg-danger-bg hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
          >
            <LogOut className="size-5" aria-hidden="true" />
            <span className="text-[11px]/tight font-medium">Keluar</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
