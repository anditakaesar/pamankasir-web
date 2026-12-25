import { AccessDenied } from "@/components/layout/access-denied";
import { StoreProfileWorkspace } from "@/components/settings/store-profile-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import { getStoreProfile } from "@/lib/settings/queries";

export default async function ProfilTokoPage() {
  const { allowed, session } = await checkPagePermission("settings:store");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const profile = await getStoreProfile(session.storeId);

  return <StoreProfileWorkspace initialProfile={profile} />;
}
