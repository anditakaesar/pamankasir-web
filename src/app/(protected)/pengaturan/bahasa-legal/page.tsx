import { AccessDenied } from "@/components/layout/access-denied";
import { LanguageLegalWorkspace } from "@/components/settings/language-legal-workspace";
import { checkPagePermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import type { AppLanguage } from "@/lib/pos/types";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";

export default async function BahasaLegalPage() {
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
    select: { language: true },
  });

  const initialLanguage: AppLanguage = store?.language ?? "ID";

  return <LanguageLegalWorkspace initialLanguage={initialLanguage} />;
}
