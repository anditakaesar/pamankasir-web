import { AccessDenied } from "@/components/layout/access-denied";
import { MenuCatalogWorkspace } from "@/components/menu/menu-catalog-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getMenuCatalogAdminData } from "@/lib/menu/queries";
import {
  getFirstAllowedStoreRoute,
  hasAnyPermission,
  hasPermission,
} from "@/lib/rbac/service";

export default async function MenuPage() {
  const { allowed, session } = await checkPagePermission("menu:read");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const data = await getMenuCatalogAdminData(session.storeId);
  const canManageMenu = hasPermission(session.permissions, "menu:manage");
  const canToggleStatus = hasAnyPermission(session.permissions, [
    "menu:toggle_status",
    "menu:manage",
  ]);

  return (
    <MenuCatalogWorkspace
      initialData={data}
      canManageMenu={canManageMenu}
      canToggleStatus={canToggleStatus}
    />
  );
}
