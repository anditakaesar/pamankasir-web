import { AccessDenied } from "@/components/layout/access-denied";
import { PosRegisterWorkspace } from "@/components/pos/pos-register-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { getOrderById } from "@/lib/pos/order-queries";
import { getPosRegisterData } from "@/lib/pos/queries";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function KasirPage({
  searchParams,
}: {
  searchParams: Promise<{ editOrderId?: string }>;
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
  const editOrderId = sp.editOrderId?.trim() || null;

  const [data, candidateOrder] = await Promise.all([
    getPosRegisterData(session.storeId),
    editOrderId ? getOrderById(session.storeId, editOrderId) : null,
  ]);

  const initialEditOrder =
    candidateOrder && candidateOrder.status === "OPEN" ? candidateOrder : null;

  return (
    <PosRegisterWorkspace data={data} initialEditOrder={initialEditOrder} />
  );
}
