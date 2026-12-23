import { PosRegisterWorkspace } from "@/components/pos/pos-register-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getPosRegisterData } from "@/lib/pos/queries";

export default async function KasirPage() {
  const session = await requireSession();
  const data = await getPosRegisterData(session.storeId);

  return <PosRegisterWorkspace data={data} />;
}
