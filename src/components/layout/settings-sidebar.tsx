"use client";

import {
  FileText,
  MessageCircle,
  Palette,
  Percent,
  Printer,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/messages-id";
import type { PermissionCode } from "@/lib/rbac/permissions";
import { APP_VERSION_LABEL } from "@/lib/version";

const SETTINGS_ITEMS: Array<{
  href: string;
  labelKey: TranslationKey;
  icon: typeof Store;
  requiredPermission: PermissionCode;
}> = [
  {
    href: "/pengaturan/profil-toko",
    labelKey: "nav.settingsStoreProfile",
    icon: Store,
    requiredPermission: "settings:store",
  },
  {
    href: "/pengaturan/biaya-tambahan",
    labelKey: "nav.settingsCharges",
    icon: Percent,
    requiredPermission: "settings:charges",
  },
  {
    href: "/pengaturan/printer",
    labelKey: "nav.settingsPrinter",
    icon: Printer,
    requiredPermission: "settings:printer",
  },
  {
    href: "/pengaturan/whatsapp",
    labelKey: "nav.settingsWhatsapp",
    icon: MessageCircle,
    requiredPermission: "settings:store",
  },
  {
    href: "/pengaturan/pengguna",
    labelKey: "nav.settingsMembers",
    icon: Users,
    requiredPermission: "members:manage",
  },
  {
    href: "/pengaturan/peran",
    labelKey: "nav.settingsRoles",
    icon: ShieldCheck,
    requiredPermission: "roles:manage",
  },
  {
    href: "/pengaturan/tampilan",
    labelKey: "nav.settingsAppearance",
    icon: Palette,
    requiredPermission: "settings:store",
  },
  {
    href: "/pengaturan/bahasa-legal",
    labelKey: "nav.settingsLanguageLegal",
    icon: FileText,
    requiredPermission: "settings:store",
  },
];

export function SettingsSidebar({
  storeName,
  permissions,
}: {
  storeName: string;
  permissions: PermissionCode[];
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const permSet = new Set(permissions);
  const visibleItems = SETTINGS_ITEMS.filter((item) =>
    permSet.has(item.requiredPermission),
  );

  return (
    <>
      {/* Tablet Portrait (< lg): horizontal scrollable tab strip */}
      <nav
        aria-label={t("nav.settingsAria")}
        className="hidden shrink-0 flex-col gap-2 border-b border-border-subtle bg-surface px-4 py-3 md:flex lg:hidden"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-base font-bold text-ink-primary">
            {t("nav.settingsTitle")}
          </h1>
          <span className="text-xs text-ink-muted">
            {storeName} • {APP_VERSION_LABEL}
          </span>
        </div>
        <div className="scrollbar-none flex gap-2 overflow-x-auto pb-0.5">
          {visibleItems.map(({ href, labelKey, icon: Icon }) => {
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
                {t(labelKey)}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Landscape & Desktop (lg+): 240px left vertical sidebar */}
      <aside
        aria-label={t("nav.settingsAria")}
        className="hidden h-full w-[240px] shrink-0 flex-col justify-between border-r border-border-subtle bg-surface p-4 lg:flex"
      >
        <div className="flex flex-col gap-4">
          <div className="px-2">
            <h1 className="text-lg font-bold text-ink-primary">
              {t("nav.settingsTitle")}
            </h1>
            <p className="text-xs text-ink-muted">
              {t("nav.settingsSubtitle")}
            </p>
          </div>

          <nav className="flex flex-col gap-1">
            {visibleItems.map(({ href, labelKey, icon: Icon }) => {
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
                  <span>{t(labelKey)}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border-subtle px-2 pt-3 text-xs text-ink-muted">
          <p className="font-semibold text-ink-secondary">
            Paman Kasir {APP_VERSION_LABEL}
          </p>
          <p className="mt-0.5 truncate">
            {t("nav.licenseFooter", { storeName })}
          </p>
        </div>
      </aside>
    </>
  );
}
