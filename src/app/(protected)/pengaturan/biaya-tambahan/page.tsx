import { ChargesWorkspace } from "@/components/settings/charges-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getChargesAdminData } from "@/lib/settings/queries";

export default async function BiayaTambahanPage() {
  const session = await requireSession();
  const data = await getChargesAdminData(session.storeId);

  return <ChargesWorkspace initialData={data} />;
}
