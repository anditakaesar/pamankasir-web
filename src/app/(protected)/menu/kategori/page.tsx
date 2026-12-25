import { AccessDenied } from "@/components/layout/access-denied";
import { CategoriesWorkspace } from "@/components/menu/categories-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getCategoriesAdminData } from "@/lib/menu/queries";
import { getFirstAllowedStoreRoute, hasPermission } from "@/lib/rbac/service";

export default async function KategoriPage() {
  const { allowed, session } = await checkPagePermission("menu:read");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const data = await getCategoriesAdminData(session.storeId);
  const canManageMenu = hasPermission(session.permissions, "menu:manage");

  return (
    <CategoriesWorkspace initialData={data} canManageMenu={canManageMenu} />
  );
}
