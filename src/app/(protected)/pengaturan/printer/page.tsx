import { AccessDenied } from "@/components/layout/access-denied";
import { PrinterSettingsWorkspace } from "@/components/settings/printer-settings-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import { getStorePrinterSettings } from "@/lib/settings/queries";

export default async function PrinterPage() {
  const { allowed, session } = await checkPagePermission("settings:printer");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const profile = await getStorePrinterSettings(session.storeId);

  return <PrinterSettingsWorkspace store={profile} />;
}
