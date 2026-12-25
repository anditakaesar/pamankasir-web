"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  getVisibleNavItems,
  isBottomNavVisible,
  isNavItemActive,
} from "@/components/layout/nav-items";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { PermissionCode } from "@/lib/rbac/permissions";

export function BottomNav({ permissions }: { permissions: PermissionCode[] }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const visibleItems = getVisibleNavItems(permissions);

  if (!isBottomNavVisible(pathname) || visibleItems.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={t("nav.mobileAria")}
      className="shrink-0 border-t border-border-subtle bg-surface pb-safe md:hidden"
    >
      <div className="flex h-16 items-center justify-around px-2">
        {visibleItems.map(
          ({ key, mobileHref, labelKey, matchPrefix, icon: Icon }) => {
            const isActive = isNavItemActive(pathname, matchPrefix);

            return (
              <Link
                key={key}
                href={mobileHref}
                aria-current={isActive ? "page" : undefined}
                className="group flex min-h-11 min-w-16 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors",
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
      </div>
    </nav>
  );
}
