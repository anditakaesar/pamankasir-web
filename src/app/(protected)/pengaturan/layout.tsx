import { SettingsSidebar } from "@/components/layout/settings-sidebar";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

export default async function SettingsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireSession();
  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { name: true },
  });

  const storeName = store?.name ?? "Paman Kasir";

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <SettingsSidebar storeName={storeName} />
      <div className="min-h-0 flex-1 overflow-y-auto p-0 md:p-6">
        {children}
      </div>
    </div>
  );
}
