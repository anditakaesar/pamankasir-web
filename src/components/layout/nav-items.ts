import {
  LayoutGrid,
  ReceiptText,
  Settings,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  key: string;
  label: string;
  matchPrefix: string;
  railHref: string;
  mobileHref: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    key: "kasir",
    label: "Kasir",
    matchPrefix: "/kasir",
    railHref: "/kasir",
    mobileHref: "/kasir",
    icon: LayoutGrid,
  },
  {
    key: "pesanan",
    label: "Pesanan",
    matchPrefix: "/pesanan",
    railHref: "/pesanan",
    mobileHref: "/pesanan",
    icon: ReceiptText,
  },
  {
    key: "menu",
    label: "Menu",
    matchPrefix: "/menu",
    railHref: "/menu",
    mobileHref: "/menu",
    icon: UtensilsCrossed,
  },
  {
    key: "pengaturan",
    label: "Pengaturan",
    matchPrefix: "/pengaturan",
    railHref: "/pengaturan/profil-toko",
    mobileHref: "/pengaturan",
    icon: Settings,
  },
];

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
