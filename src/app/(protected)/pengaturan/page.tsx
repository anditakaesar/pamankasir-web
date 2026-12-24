import { DesktopSettingsRedirect } from "@/components/settings/desktop-settings-redirect";
import { SettingsHub } from "@/components/settings/settings-hub";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

export default async function PengaturanIndexPage() {
  const session = await requireSession();

  const [store, activeChargesCount] = await Promise.all([
    prisma.store.findUnique({
      where: { id: session.storeId },
      select: { name: true, address: true },
    }),
    prisma.additionalCharge.count({
      where: { storeId: session.storeId, isActive: true },
    }),
  ]);

  return (
    <>
      <DesktopSettingsRedirect />
      <SettingsHub
        storeName={store?.name ?? "Paman Kasir"}
        storeAddress={store?.address ?? ""}
        activeChargesCount={activeChargesCount}
        email={session.email}
      />
    </>
  );
}
