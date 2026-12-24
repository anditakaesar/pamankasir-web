"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/messages-id";

const MENU_TABS: Array<{
  href: string;
  labelKey: TranslationKey;
  exact: boolean;
}> = [
  { href: "/menu", labelKey: "menu.tabCatalog", exact: true },
  { href: "/menu/kategori", labelKey: "menu.tabCategories", exact: false },
  { href: "/menu/varian", labelKey: "menu.tabVariants", exact: false },
];

export interface MenuPageHeaderProps {
  subtitle: string;
  action?: ReactNode;
}

export function MenuPageHeader({ subtitle, action }: MenuPageHeaderProps) {
  const pathname = usePathname();
  const { t, language } = useI18n();
  const subMenuAria =
    language === "EN" ? "Catalog sub-menu" : "Sub-menu katalog";

  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-4 pt-4 pb-3.5 md:px-6 md:pt-5 md:pb-0">
      <div className="flex items-center justify-between gap-3 md:flex-wrap md:gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-ink-primary md:text-2xl">
            {t("menu.title")}
          </h1>
          <p className="mt-0.5 truncate text-xs text-ink-secondary md:text-sm">
            {subtitle}
          </p>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      {/* Mobile Segmented Control Tabs */}
      <nav
        aria-label={subMenuAria}
        className="mt-3.5 grid grid-cols-3 gap-1 rounded-xl bg-surface-tonal p-1 md:hidden"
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
                "inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-center text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary",
                isActive
                  ? "bg-surface text-primary shadow-xs"
                  : "text-ink-secondary hover:text-ink-primary",
              )}
            >
              {t(tab.labelKey)}
            </Link>
          );
        })}
      </nav>

      {/* Desktop/Tablet Underline Tabs */}
      <nav
        aria-label={subMenuAria}
        className="mt-4 -mb-px hidden items-center gap-6 overflow-x-auto md:flex"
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
              {t(tab.labelKey)}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
