import { StoreProfileWorkspace } from "@/components/settings/store-profile-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getStoreProfile } from "@/lib/settings/queries";

export default async function ProfilTokoPage() {
  const session = await requireSession();
  const profile = await getStoreProfile(session.storeId);

  return <StoreProfileWorkspace initialProfile={profile} />;
}
