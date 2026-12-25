import { AccessDenied } from "@/components/layout/access-denied";
import { VariantsWorkspace } from "@/components/menu/variants-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getVariantsAdminData } from "@/lib/menu/queries";
import { getFirstAllowedStoreRoute, hasPermission } from "@/lib/rbac/service";

export default async function VarianPage() {
  const { allowed, session } = await checkPagePermission("menu:read");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const data = await getVariantsAdminData(session.storeId);
  const canManageMenu = hasPermission(session.permissions, "menu:manage");

  return <VariantsWorkspace initialData={data} canManageMenu={canManageMenu} />;
}
