import { LanguageLegalWorkspace } from "@/components/settings/language-legal-workspace";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import type { AppLanguage } from "@/lib/pos/types";

export default async function BahasaLegalPage() {
  const session = await requireSession();
  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { language: true },
  });

  const initialLanguage: AppLanguage = store?.language ?? "ID";

  return <LanguageLegalWorkspace initialLanguage={initialLanguage} />;
}
