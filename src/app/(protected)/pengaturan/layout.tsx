import { AccessDenied } from "@/components/layout/access-denied";
import { SettingsSidebar } from "@/components/layout/settings-sidebar";
import { requireStoreSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import {
  getFirstAllowedSettingsRoute,
  getFirstAllowedStoreRoute,
} from "@/lib/rbac/service";

export default async function SettingsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireStoreSession();
  const firstSettingsRoute = getFirstAllowedSettingsRoute(session.permissions);

  if (!firstSettingsRoute) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { name: true },
  });

  const storeName = store?.name ?? session.storeName;
  const permissions = Array.from(session.permissions);

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <SettingsSidebar storeName={storeName} permissions={permissions} />
      <div className="min-h-0 flex-1 overflow-y-auto p-0 md:p-6">
        {children}
      </div>
    </div>
  );
}
