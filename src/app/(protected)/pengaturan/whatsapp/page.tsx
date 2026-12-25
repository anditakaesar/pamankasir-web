import { AccessDenied } from "@/components/layout/access-denied";
import { WhatsappTemplateWorkspace } from "@/components/settings/whatsapp-template-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import { getStoreWhatsappSettings } from "@/lib/settings/queries";

export default async function WhatsappPage() {
  const { allowed, session } = await checkPagePermission("settings:store");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const settings = await getStoreWhatsappSettings(session.storeId);

  return <WhatsappTemplateWorkspace initialSettings={settings} />;
}
