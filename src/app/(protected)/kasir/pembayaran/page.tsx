import { AccessDenied } from "@/components/layout/access-denied";
import { PaymentCheckoutWorkspace } from "@/components/pos/payment-checkout-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function PembayaranPage() {
  const { allowed, session } = await checkPagePermission("pos:access");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      whatsappChannel: true,
      whatsappTemplate: true,
    },
  });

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
    />
  );
}
