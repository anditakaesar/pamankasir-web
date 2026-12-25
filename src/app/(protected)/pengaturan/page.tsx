import { DesktopSettingsRedirect } from "@/components/settings/desktop-settings-redirect";
import { SettingsHub } from "@/components/settings/settings-hub";
import { requireStoreSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getFirstAllowedSettingsRoute } from "@/lib/rbac/service";

export default async function PengaturanIndexPage() {
  const session = await requireStoreSession();
  const permissions = Array.from(session.permissions);
  const firstSettingsRoute = getFirstAllowedSettingsRoute(session.permissions);

  const [store, activeChargesCount] = await Promise.all([
    prisma.store.findUnique({
      where: { id: session.storeId },
      select: {
        name: true,
        address: true,
        whatsappChannel: true,
        language: true,
        theme: true,
        printMode: true,
      },
    }),
    prisma.additionalCharge.count({
      where: { storeId: session.storeId, isActive: true },
    }),
  ]);

  return (
    <>
      <DesktopSettingsRedirect targetHref={firstSettingsRoute} />
      <SettingsHub
        storeName={store?.name ?? session.storeName}
        storeAddress={store?.address ?? ""}
        activeChargesCount={activeChargesCount}
        whatsappChannel={store?.whatsappChannel ?? "WA_WEB"}
        language={store?.language ?? "ID"}
        theme={store?.theme ?? "TEAL"}
        printMode={store?.printMode ?? "BROWSER_58MM"}
        email={session.email}
        permissions={permissions}
      />
    </>
  );
}
