import { CartProvider } from "@/components/pos/cart-provider";
import { requireSession } from "@/lib/auth-guard";
import { getPosCharges } from "@/lib/pos/queries";

export default async function KasirLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireSession();
  const charges = await getPosCharges(session.storeId);

  return (
    <CartProvider storeId={session.storeId} charges={charges}>
      {children}
    </CartProvider>
  );
}
