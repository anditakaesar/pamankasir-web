"use client";

import {
  Building2,
  Globe,
  LogOut,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logoutAction } from "@/lib/actions/auth-actions";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/messages-id";
import { APP_VERSION_LABEL } from "@/lib/version";

const ADMIN_NAV_ITEMS: Array<{
  href: string;
  labelKey: TranslationKey;
  icon: typeof Store;
}> = [
  { href: "/admin/stores", labelKey: "admin.navStores", icon: Building2 },
  { href: "/admin/users", labelKey: "admin.navUsers", icon: Users },
  { href: "/admin/roles", labelKey: "admin.navRoles", icon: ShieldCheck },
];

export interface AdminShellProps {
  adminName: string | null;
  adminEmail: string;
  children: React.ReactNode;
}

export function AdminShell({
  adminName,
  adminEmail,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, language, setLanguage } = useI18n();

  const toggleLanguage = () => {
    setLanguage(language === "ID" ? "EN" : "ID");
    router.refresh();
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas md:flex-row">
      {/* Mobile / Portrait Header */}
      <header className="flex shrink-0 flex-col gap-2 border-b border-border-subtle bg-surface px-4 py-3 md:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
              <Store className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-primary">
                Paman Kasir
              </p>
              <p className="truncate text-[11px] font-medium text-primary">
                {t("admin.badge")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary"
              aria-label="Toggle language"
            >
              <Globe className="size-4" aria-hidden="true" />
              <span>{language}</span>
            </button>

            <form action={logoutAction}>
              <button
                type="submit"
                aria-label={t("nav.logout")}
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-danger-bg hover:text-danger"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        <nav
          aria-label={t("admin.title")}
          className="scrollbar-none flex gap-2 overflow-x-auto pb-0.5"
        >
          {ADMIN_NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
            const isActive =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-active-pill text-on-primary-container"
                    : "bg-surface-tonal text-ink-secondary hover:text-ink-primary",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {t(labelKey)}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden h-dvh w-[248px] shrink-0 flex-col justify-between border-r border-border-subtle bg-surface p-4 md:flex">
        <div className="flex flex-col gap-6">
          <Link
            href="/admin/stores"
            className="flex items-center gap-3 rounded-xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-xs">
              <Store className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-primary">
                Paman Kasir
              </p>
              <p className="truncate text-xs font-semibold text-primary">
                {t("admin.badge")}
              </p>
            </div>
          </Link>

          <nav aria-label={t("admin.title")} className="flex flex-col gap-1">
            {ADMIN_NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
              const isActive =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                    isActive
                      ? "bg-active-pill text-on-primary-container"
                      : "text-ink-secondary hover:bg-surface-tonal hover:text-ink-primary",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{t(labelKey)}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary"
          >
            <span className="flex items-center gap-2.5">
              <Globe className="size-4" aria-hidden="true" />
              <span>{language === "EN" ? "Language" : "Bahasa"}</span>
            </span>
            <span className="rounded-full bg-surface-tonal px-2.5 py-0.5 text-xs font-semibold text-ink-primary">
              {language}
            </span>
          </button>

          <div className="px-3">
            <p className="truncate text-xs font-semibold text-ink-primary">
              {adminName || t("admin.badge")}
            </p>
            <p className="truncate text-xs text-ink-muted">{adminEmail}</p>
            <p className="mt-1 text-[11px] text-ink-muted">
              Paman Kasir {APP_VERSION_LABEL}
            </p>
          </div>

          <form action={logoutAction} className="w-full">
            <button
              type="submit"
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-danger-bg hover:text-danger focus-visible:outline-2 focus-visible:outline-danger"
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              <span>{t("nav.logout")}</span>
            </button>
          </form>
        </div>
      </aside>

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
