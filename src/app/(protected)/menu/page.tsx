import { MenuCatalogWorkspace } from "@/components/menu/menu-catalog-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getMenuCatalogAdminData } from "@/lib/menu/queries";

export default async function MenuPage() {
  const session = await requireSession();
  const data = await getMenuCatalogAdminData(session.storeId);

  return <MenuCatalogWorkspace initialData={data} />;
}
