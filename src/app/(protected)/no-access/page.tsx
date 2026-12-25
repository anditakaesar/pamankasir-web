import { LogOut, ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/actions/auth-actions";
import { requireStoreSession } from "@/lib/auth-guard";
import { getFirstAllowedStoreRoute } from "@/lib/rbac/service";
import { cookies } from "next/headers";
import { messagesEn } from "@/lib/i18n/messages-en";
import { messagesId } from "@/lib/i18n/messages-id";
import { LANGUAGE_COOKIE_NAME, parseAppLanguage } from "@/lib/i18n/types";
import { prisma } from "@/lib/db";

export default async function NoAccessPage() {
  const session = await requireStoreSession();
  const firstRoute = getFirstAllowedStoreRoute(session.permissions);
  if (firstRoute) {
    redirect(firstRoute);
  }

  const [store, cookieStore] = await Promise.all([
    prisma.store.findUnique({
      where: { id: session.storeId },
      select: { name: true, language: true },
    }),
    cookies(),
  ]);

  const cookieLang = cookieStore.get(LANGUAGE_COOKIE_NAME)?.value;
  const effectiveLang =
    store?.language ?? (cookieLang ? parseAppLanguage(cookieLang) : "ID");
  const dict = effectiveLang === "EN" ? messagesEn : messagesId;
  const storeName = store?.name ?? session.storeName;

  return (
    <div className="flex h-full min-h-[70vh] items-center justify-center p-6">
      <section className="flex w-full max-w-md flex-col items-center gap-5 rounded-3xl border border-border-subtle bg-surface p-8 text-center shadow-xs">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-cat-bakery-bg text-cat-bakery-fg">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </span>

        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-bold text-ink-primary">
            {dict["auth.noAccessTitle"]}
          </h1>
          <p className="text-sm/6 text-ink-secondary">
            {dict["auth.noAccessDesc"]}
          </p>
        </div>

        <div className="w-full rounded-2xl border border-border-subtle bg-surface-subtle px-4 py-3 text-left text-xs text-ink-secondary">
          <p className="font-semibold text-ink-primary">{storeName}</p>
          <p className="mt-0.5 truncate">{session.email}</p>
        </div>

        <form action={logoutAction} className="w-full">
          <Button type="submit" variant="outlined" className="w-full">
            <LogOut className="size-4" aria-hidden="true" />
            <span>{dict["nav.logout"]}</span>
          </Button>
        </form>
      </section>
    </div>
  );
}
