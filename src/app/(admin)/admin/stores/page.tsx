import { StoresWorkspace } from "@/components/admin/stores-workspace";
import { listAdminStores } from "@/lib/admin/queries";
import { requireSuperAdmin } from "@/lib/auth-guard";

export default async function AdminStoresPage() {
  await requireSuperAdmin();
  const stores = await listAdminStores();

  return <StoresWorkspace initialStores={stores} />;
}
