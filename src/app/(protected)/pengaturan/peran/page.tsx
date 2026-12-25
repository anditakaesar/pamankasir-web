import { AccessDenied } from "@/components/layout/access-denied";
import { RolesWorkspace } from "@/components/settings/roles-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import { listStoreRoles } from "@/lib/settings/store-rbac-queries";

export default async function PeranPage() {
  const { allowed, session } = await checkPagePermission("roles:manage");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const roles = await listStoreRoles(session.storeId);

  return (
    <RolesWorkspace
      initialRoles={roles}
      actorIsOwner={session.isOwner}
      actorPermissions={Array.from(session.permissions)}
    />
  );
}
