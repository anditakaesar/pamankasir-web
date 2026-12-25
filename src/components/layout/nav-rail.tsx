"use client";

import { LogOut, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  getVisibleNavItems,
  isNavItemActive,
} from "@/components/layout/nav-items";
import { logoutAction } from "@/lib/actions/auth-actions";
import { cn, getStoreInitials } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { PermissionCode } from "@/lib/rbac/permissions";

export function NavRail({
  storeName,
  permissions,
}: {
  storeName: string;
  permissions: PermissionCode[];
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const initials = getStoreInitials(storeName);
  const visibleItems = getVisibleNavItems(permissions);
  const homeHref = visibleItems[0]?.railHref ?? "/no-access";

  return (
    <aside
      aria-label={t("nav.mainAria")}
      className="hidden h-dvh w-[88px] shrink-0 flex-col items-center justify-between overflow-y-auto border-r border-border-subtle bg-surface px-2 py-4 md:flex"
    >
      {/* Top Brand Mark */}
      <Link
        href={homeHref}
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
        {visibleItems.map(
          ({ key, railHref, labelKey, matchPrefix, icon: Icon }) => {
            const isActive = isNavItemActive(pathname, matchPrefix);

            return (
              <Link
                key={key}
                href={railHref}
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
                  {t(labelKey)}
                </span>
              </Link>
            );
          },
        )}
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
            <span className="text-[11px]/tight font-medium">
              {t("nav.logout")}
            </span>
          </button>
        </form>
      </div>
    </aside>
  );
}
