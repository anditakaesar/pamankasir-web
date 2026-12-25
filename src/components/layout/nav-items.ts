import {
  LayoutGrid,
  ReceiptText,
  Settings,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/lib/i18n/messages-id";
import type { PermissionCode } from "@/lib/rbac/permissions";

export interface NavItem {
  key: string;
  labelKey: TranslationKey;
  matchPrefix: string;
  railHref: string;
  mobileHref: string;
  icon: LucideIcon;
  requiredAnyPermissions: readonly PermissionCode[];
}

export const SETTINGS_ANY_PERMISSIONS: readonly PermissionCode[] = [
  "settings:store",
  "settings:charges",
  "settings:printer",
  "members:manage",
  "roles:manage",
];

export const NAV_ITEMS: NavItem[] = [
  {
    key: "kasir",
    labelKey: "nav.kasir",
    matchPrefix: "/kasir",
    railHref: "/kasir",
    mobileHref: "/kasir",
    icon: LayoutGrid,
    requiredAnyPermissions: ["pos:access"],
  },
  {
    key: "pesanan",
    labelKey: "nav.pesanan",
    matchPrefix: "/pesanan",
    railHref: "/pesanan",
    mobileHref: "/pesanan",
    icon: ReceiptText,
    requiredAnyPermissions: ["orders:read"],
  },
  {
    key: "menu",
    labelKey: "nav.menu",
    matchPrefix: "/menu",
    railHref: "/menu",
    mobileHref: "/menu",
    icon: UtensilsCrossed,
    requiredAnyPermissions: ["menu:read"],
  },
  {
    key: "pengaturan",
    labelKey: "nav.pengaturan",
    matchPrefix: "/pengaturan",
    railHref: "/pengaturan/profil-toko",
    mobileHref: "/pengaturan",
    icon: Settings,
    requiredAnyPermissions: SETTINGS_ANY_PERMISSIONS,
  },
];

const SETTINGS_ROUTE_ORDER: ReadonlyArray<{
  permission: PermissionCode;
  href: string;
}> = [
  { permission: "settings:store", href: "/pengaturan/profil-toko" },
  { permission: "settings:charges", href: "/pengaturan/biaya-tambahan" },
  { permission: "settings:printer", href: "/pengaturan/printer" },
  { permission: "members:manage", href: "/pengaturan/pengguna" },
  { permission: "roles:manage", href: "/pengaturan/peran" },
];

export function resolveSettingsRailHref(
  permissions: readonly PermissionCode[],
): string {
  const permSet = new Set(permissions);
  for (const entry of SETTINGS_ROUTE_ORDER) {
    if (permSet.has(entry.permission)) {
      return entry.href;
    }
  }
  return "/pengaturan";
}

export function getVisibleNavItems(
  permissions: readonly PermissionCode[],
): NavItem[] {
  const permSet = new Set(permissions);
  const settingsHref = resolveSettingsRailHref(permissions);

  return NAV_ITEMS.filter((item) =>
    item.requiredAnyPermissions.some((code) => permSet.has(code)),
  ).map((item) =>
    item.key === "pengaturan" ? { ...item, railHref: settingsHref } : item,
  );
}

const BOTTOM_NAV_ROOT_PATHS = new Set([
  "/kasir",
  "/pesanan",
  "/menu",
  "/menu/kategori",
  "/menu/varian",
  "/pengaturan",
]);

export function isNavItemActive(
  pathname: string,
  matchPrefix: string,
): boolean {
  return pathname === matchPrefix || pathname.startsWith(`${matchPrefix}/`);
}

export function isBottomNavVisible(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  return BOTTOM_NAV_ROOT_PATHS.has(normalized);
}
