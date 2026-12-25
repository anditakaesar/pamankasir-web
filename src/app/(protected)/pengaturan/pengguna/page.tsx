import { AccessDenied } from "@/components/layout/access-denied";
import { MembersWorkspace } from "@/components/settings/members-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import {
  listStoreMembers,
  listStoreRoles,
} from "@/lib/settings/store-rbac-queries";

export default async function PenggunaPage() {
  const { allowed, session } = await checkPagePermission("members:manage");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const [members, roles] = await Promise.all([
    listStoreMembers(session.storeId),
    listStoreRoles(session.storeId),
  ]);

  return (
    <MembersWorkspace
      initialMembers={members}
      roles={roles}
      actorIsOwner={session.isOwner}
      actorPermissions={Array.from(session.permissions)}
    />
  );
}
