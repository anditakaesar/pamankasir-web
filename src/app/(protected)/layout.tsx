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
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <NavRail storeName={storeName} />
      <main className="min-w-0 flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
