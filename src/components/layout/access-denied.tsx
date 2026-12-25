"use client";

import { Lock, LogOut } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/actions/auth-actions";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface AccessDeniedProps {
  fallbackHref?: string | null;
}

export function AccessDenied({ fallbackHref }: AccessDeniedProps) {
  const { t } = useI18n();

  return (
    <div className="flex h-full min-h-[60vh] items-center justify-center p-6">
      <section className="flex w-full max-w-md flex-col items-center gap-4 rounded-3xl border border-border-subtle bg-surface p-8 text-center shadow-xs">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-danger-bg text-danger">
          <Lock className="size-7" aria-hidden="true" />
        </span>

        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-bold tracking-wider text-danger uppercase">
            403
          </p>
          <h1 className="text-xl font-bold text-ink-primary">
            {t("auth.accessDeniedTitle")}
          </h1>
          <p className="text-sm/6 text-ink-secondary">
            {t("auth.accessDeniedDesc")}
          </p>
        </div>

        <div className="mt-2 flex w-full flex-col gap-2">
          {fallbackHref ? (
            <Link
              href={fallbackHref}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("auth.backToAllowedPage")}
            </Link>
          ) : (
            <form action={logoutAction} className="w-full">
              <Button type="submit" variant="outlined" className="w-full">
                <LogOut className="size-4" aria-hidden="true" />
                <span>{t("nav.logout")}</span>
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
