import { AccessDenied } from "@/components/layout/access-denied";
import { PosRegisterWorkspace } from "@/components/pos/pos-register-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getPosRegisterData } from "@/lib/pos/queries";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function KasirPage() {
  const { allowed, session } = await checkPagePermission("pos:access");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const data = await getPosRegisterData(session.storeId);

  return <PosRegisterWorkspace data={data} />;
}
