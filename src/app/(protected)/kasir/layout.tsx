import { AccessDenied } from "@/components/layout/access-denied";
import { CartProvider } from "@/components/pos/cart-provider";
import { checkPagePermission } from "@/lib/auth-guard";
import { getPosCharges } from "@/lib/pos/queries";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function KasirLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { allowed, session } = await checkPagePermission("pos:access");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const charges = await getPosCharges(session.storeId);

  return (
    <CartProvider
      key={session.storeId}
      storeId={session.storeId}
      charges={charges}
    >
      {children}
    </CartProvider>
  );
}
