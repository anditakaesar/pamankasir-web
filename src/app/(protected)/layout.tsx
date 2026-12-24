import { BottomNav } from "@/components/layout/bottom-nav";
import { NavRail } from "@/components/layout/nav-rail";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

export default async function ProtectedLayout({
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
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas md:flex-row">
      <NavRail storeName={storeName} />
      <main className="min-h-0 min-w-0 flex-1 overflow-hidden">{children}</main>
      <BottomNav />
    </div>
  );
}
