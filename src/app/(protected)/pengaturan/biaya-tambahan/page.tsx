import { AccessDenied } from "@/components/layout/access-denied";
import { ChargesWorkspace } from "@/components/settings/charges-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import { getChargesAdminData } from "@/lib/settings/queries";

export default async function BiayaTambahanPage() {
  const { allowed, session } = await checkPagePermission("settings:charges");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const data = await getChargesAdminData(session.storeId);

  return <ChargesWorkspace initialData={data} />;
}
