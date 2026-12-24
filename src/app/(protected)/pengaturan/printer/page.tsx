import { PrinterBrowserWorkspace } from "@/components/settings/printer-browser-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getStoreProfile } from "@/lib/settings/queries";

export default async function PrinterPage() {
  const session = await requireSession();
  const profile = await getStoreProfile(session.storeId);

  return <PrinterBrowserWorkspace store={profile} />;
}
