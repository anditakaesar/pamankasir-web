import { PaymentCheckoutWorkspace } from "@/components/pos/payment-checkout-workspace";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";

export default async function PembayaranPage() {
  const session = await requireSession();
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
          name: "Paman Kasir",
          address: "",
          phone: "",
          whatsappChannel: "WA_WEB",
          whatsappTemplate: "",
        }
      }
    />
  );
}
