"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  NAV_ITEMS,
  isBottomNavVisible,
  isNavItemActive,
} from "@/components/layout/nav-items";
import { cn } from "@/lib/format";

export function BottomNav() {
  const pathname = usePathname();

  if (!isBottomNavVisible(pathname)) {
    return null;
  }

  return (
    <nav
      aria-label="Navigasi utama"
      className="shrink-0 border-t border-border-subtle bg-surface pb-safe md:hidden"
    >
      <div className="flex h-16 items-center justify-around px-2">
        {NAV_ITEMS.map(
          ({ key, mobileHref, label, matchPrefix, icon: Icon }) => {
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
                  {label}
                </span>
              </Link>
            );
          },
        )}
      </div>
    </nav>
  );
}
