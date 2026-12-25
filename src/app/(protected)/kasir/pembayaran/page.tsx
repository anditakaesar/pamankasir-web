import { AccessDenied } from "@/components/layout/access-denied";
import { PaymentCheckoutWorkspace } from "@/components/pos/payment-checkout-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getOrderById } from "@/lib/pos/order-queries";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function PembayaranPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  const { allowed, session } = await checkPagePermission("pos:access");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const sp = await searchParams;
  const orderId = sp.orderId?.trim() || null;

  const [store, candidateOrder] = await Promise.all([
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
    orderId ? getOrderById(session.storeId, orderId) : null,
  ]);

  const initialOpenOrder =
    candidateOrder && candidateOrder.status === "OPEN" ? candidateOrder : null;

  return (
    <PaymentCheckoutWorkspace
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
      initialOpenOrder={initialOpenOrder}
    />
  );
}
