import { AccessDenied } from "@/components/layout/access-denied";
import { OrdersHistoryWorkspace } from "@/components/orders/orders-history-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getOrdersListAndKpis } from "@/lib/pos/order-queries";
import { getFirstAllowedStoreRoute, hasPermission } from "@/lib/rbac/service";

export default async function PesananPage() {
  const { allowed, session } = await checkPagePermission("orders:read");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const [store, initialData] = await Promise.all([
    prisma.store.findUnique({
      where: { id: session.storeId },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        whatsappChannel: true,
        whatsappTemplate: true,
      },
    }),
    getOrdersListAndKpis({
      storeId: session.storeId,
      datePreset: "today",
    }),
  ]);

  return (
    <OrdersHistoryWorkspace
      store={
        store ?? {
          id: session.storeId,
          name: session.storeName,
          address: "",
          phone: "",
          whatsappChannel: "WA_WEB",
          whatsappTemplate: "",
        }
      }
      initialData={initialData}
      canAccessPos={hasPermission(session.permissions, "pos:access")}
      canVoidPaid={hasPermission(session.permissions, "orders:void")}
    />
  );
}
