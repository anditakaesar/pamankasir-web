"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";

const MENU_TABS = [
  { href: "/menu", label: "Daftar Menu", exact: true },
  { href: "/menu/kategori", label: "Kategori", exact: false },
  { href: "/menu/varian", label: "Varian", exact: false },
] as const;

export interface MenuPageHeaderProps {
  subtitle: string;
  action?: ReactNode;
}

export function MenuPageHeader({ subtitle, action }: MenuPageHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-6 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            Kelola Menu
          </h1>
          <p className="mt-0.5 text-sm text-ink-secondary">{subtitle}</p>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      <nav
        aria-label="Sub-menu katalog"
        className="mt-4 -mb-px flex items-center gap-6 overflow-x-auto"
      >
        {MENU_TABS.map((tab) => {
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative inline-flex min-h-11 shrink-0 items-center border-b-2 px-1 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary",
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-ink-secondary hover:text-ink-primary",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
