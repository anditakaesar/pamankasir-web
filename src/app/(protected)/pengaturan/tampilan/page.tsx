import { AccessDenied } from "@/components/layout/access-denied";
import { AppearanceWorkspace } from "@/components/settings/appearance-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import type { AppTheme } from "@/lib/pos/types";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function TampilanPage() {
  const { allowed, session } = await checkPagePermission("settings:store");
  if (!allowed) {
    return (
      <AccessDenied
        fallbackHref={getFirstAllowedStoreRoute(session.permissions)}
      />
    );
  }

  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { theme: true },
  });

  const initialTheme: AppTheme = store?.theme ?? "TEAL";

  return <AppearanceWorkspace initialTheme={initialTheme} />;
}
