import { VariantsWorkspace } from "@/components/menu/variants-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getVariantsAdminData } from "@/lib/menu/queries";

export default async function VarianPage() {
  const session = await requireSession();
  const data = await getVariantsAdminData(session.storeId);

  return <VariantsWorkspace initialData={data} />;
}
