import { CategoriesWorkspace } from "@/components/menu/categories-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getCategoriesAdminData } from "@/lib/menu/queries";

export default async function KategoriPage() {
  const session = await requireSession();
  const data = await getCategoriesAdminData(session.storeId);

  return <CategoriesWorkspace initialData={data} />;
}
