"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/i18n-provider";

export default function ProtectedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t, language } = useI18n();
  useEffect(() => {
    console.error("Protected route error:", error);
  }, [error]);

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-border-subtle bg-surface p-8 text-center shadow-xs">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-danger-bg text-danger">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </span>

        <h1 className="mt-4 text-xl font-bold text-ink-primary">
          {t("common.errorTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {t("common.errorDesc")}
        </p>

        {error.digest ? (
          <p className="mt-3 rounded-lg bg-surface-tonal px-3 py-1 font-mono text-xs text-ink-muted">
            {language === "EN" ? "Code" : "Kode"}: {error.digest}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button variant="primary" onClick={reset} className="rounded-full">
            <RotateCcw className="size-4" aria-hidden="true" />
            {t("common.retry")}
          </Button>
          <Link
            href="/kasir"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary"
          >
            {t("common.backToRegister")}
          </Link>
        </div>
      </div>
    </div>
  );
}
