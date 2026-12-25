"use client";

import {
  ChevronRight,
  FileText,
  LogOut,
  MessageCircle,
  Palette,
  Percent,
  Printer,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import Link from "next/link";
import { logoutAction } from "@/lib/actions/auth-actions";
import { getStoreInitials } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type {
  AppLanguage,
  AppTheme,
  PrintMode,
  WhatsappChannel,
} from "@/lib/pos/types";
import type { PermissionCode } from "@/lib/rbac/permissions";
import { getThemeLabel } from "@/lib/theme/themes";
import { APP_VERSION_LABEL } from "@/lib/version";

export interface SettingsHubProps {
  storeName: string;
  storeAddress: string;
  activeChargesCount: number;
  whatsappChannel: WhatsappChannel;
  language: AppLanguage;
  theme: AppTheme;
  printMode: PrintMode;
  email: string;
  permissions: PermissionCode[];
}

export function SettingsHub({
  storeName,
  storeAddress,
  activeChargesCount,
  whatsappChannel,
  language,
  theme,
  printMode,
  email,
  permissions,
}: SettingsHubProps) {
  const { t } = useI18n();
  const permSet = new Set(permissions);
  const initials = getStoreInitials(storeName);
  const storeSubtitle = storeAddress.trim()
    ? `${storeName} • ${storeAddress.trim()}`
    : storeName;

  const items = [
    {
      href: "/pengaturan/profil-toko",
      title: t("nav.settingsStoreProfile"),
      subtitle: storeSubtitle,
      icon: Store,
      iconClass: "bg-active-pill text-primary",
      requiredPermission: "settings:store" as PermissionCode,
    },
    {
      href: "/pengaturan/biaya-tambahan",
      title: t("nav.settingsCharges"),
      subtitle: t("settings.chargesSubtitle", { count: activeChargesCount }),
      icon: Percent,
      iconClass: "bg-cat-bakery-bg text-cat-bakery-fg",
      requiredPermission: "settings:charges" as PermissionCode,
    },
    {
      href: "/pengaturan/printer",
      title: t("nav.settingsPrinterFull"),
      subtitle:
        printMode === "WEB_BLUETOOTH"
          ? t("settings.printerSubtitleBluetooth")
          : printMode === "WEB_USB"
            ? t("settings.printerSubtitleUsb")
            : t("settings.printerSubtitle"),
      icon: Printer,
      iconClass: "bg-surface-tonal text-ink-secondary",
      requiredPermission: "settings:printer" as PermissionCode,
    },
    {
      href: "/pengaturan/whatsapp",
      title: t("nav.settingsWhatsapp"),
      subtitle:
        whatsappChannel === "CLIPBOARD"
          ? t("settings.whatsappSubtitleClipboard")
          : t("settings.whatsappSubtitleWeb"),
      icon: MessageCircle,
      iconClass: "bg-success-bg text-success",
      requiredPermission: "settings:store" as PermissionCode,
    },
    {
      href: "/pengaturan/pengguna",
      title: t("nav.settingsMembers"),
      subtitle:
        language === "EN"
          ? "Manage store staff & accounts"
          : "Kelola akun & staf toko",
      icon: Users,
      iconClass: "bg-active-pill text-primary",
      requiredPermission: "members:manage" as PermissionCode,
    },
    {
      href: "/pengaturan/peran",
      title: t("nav.settingsRoles"),
      subtitle:
        language === "EN"
          ? "Configure roles & permissions"
          : "Atur peran & hak akses",
      icon: ShieldCheck,
      iconClass: "bg-surface-tonal text-ink-secondary",
      requiredPermission: "roles:manage" as PermissionCode,
    },
    {
      href: "/pengaturan/tampilan",
      title: t("nav.settingsAppearance"),
      subtitle: getThemeLabel(theme, language),
      icon: Palette,
      iconClass: "bg-active-pill text-primary",
      requiredPermission: "settings:store" as PermissionCode,
    },
    {
      href: "/pengaturan/bahasa-legal",
      title: t("nav.settingsLanguageLegal"),
      subtitle:
        language === "EN"
          ? t("settings.languageSubtitleEn")
          : t("settings.languageSubtitleId"),
      icon: FileText,
      iconClass: "bg-surface-tonal text-ink-secondary",
      requiredPermission: "settings:store" as PermissionCode,
    },
  ].filter((item) => permSet.has(item.requiredPermission));

  return (
    <div className="flex min-h-full flex-col bg-canvas md:hidden">
      <header className="shrink-0 border-b border-border-subtle bg-surface px-4 pt-4 pb-3.5">
        <h1 className="text-xl font-bold tracking-tight text-ink-primary">
          {t("nav.settingsTitle")}
        </h1>
        <p className="mt-0.5 text-xs text-ink-secondary">
          {t("nav.settingsSubtitle")}
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        {/* Settings Menu */}
        <nav
          aria-label={t("nav.settingsAria")}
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
              {email
                ? t("settings.activeSessionWithEmail", { email })
                : t("settings.activeSession")}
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
            <span>{t("nav.logout")}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
