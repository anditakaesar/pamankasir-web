import { WhatsappTemplateWorkspace } from "@/components/settings/whatsapp-template-workspace";
import { requireSession } from "@/lib/auth-guard";
import { getStoreWhatsappSettings } from "@/lib/settings/queries";

export default async function WhatsappPage() {
  const session = await requireSession();
  const settings = await getStoreWhatsappSettings(session.storeId);

  return <WhatsappTemplateWorkspace initialSettings={settings} />;
}
