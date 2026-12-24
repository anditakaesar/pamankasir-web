import { OrdersHistoryWorkspace } from "@/components/orders/orders-history-workspace";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getOrdersListAndKpis } from "@/lib/pos/order-queries";

export default async function PesananPage() {
  const session = await requireSession();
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
          name: "Paman Kasir",
          address: "",
          phone: "",
          whatsappChannel: "WA_WEB",
          whatsappTemplate: "",
        }
      }
      initialData={initialData}
    />
  );
}
