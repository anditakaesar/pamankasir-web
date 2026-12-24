import { PrinterSettingsWorkspace } from "@/components/settings/printer-settings-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getStorePrinterSettings } from "@/lib/settings/queries";

export default async function PrinterPage() {
  const session = await requireSession();
  const profile = await getStorePrinterSettings(session.storeId);

  return <PrinterSettingsWorkspace store={profile} />;
}
