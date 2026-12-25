import { BottomNav } from "@/components/layout/bottom-nav";
import { NavRail } from "@/components/layout/nav-rail";
import { PrinterProvider } from "@/components/printer/printer-provider";
import { requireStoreSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { I18nProvider } from "@/lib/i18n/i18n-provider";
import type { AppLanguage, PrintMode } from "@/lib/pos/types";

export default async function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireStoreSession();
  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { name: true, language: true, printMode: true },
  });

  const storeName = store?.name ?? session.storeName;
  const storeLanguage: AppLanguage = store?.language ?? "ID";
  const storePrintMode: PrintMode = store?.printMode ?? "BROWSER_58MM";
  const permissions = Array.from(session.permissions);

  return (
    <I18nProvider initialLanguage={storeLanguage} syncCookie>
      <PrinterProvider
        storeId={session.storeId}
        initialPrintMode={storePrintMode}
      >
        <div className="flex h-dvh flex-col overflow-hidden bg-canvas md:flex-row">
          <NavRail storeName={storeName} permissions={permissions} />
          <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
            {children}
          </main>
          <BottomNav permissions={permissions} />
        </div>
      </PrinterProvider>
    </I18nProvider>
  );
}
