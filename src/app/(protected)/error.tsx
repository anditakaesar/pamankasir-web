"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ProtectedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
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
          Terjadi kesalahan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Halaman gagal dimuat atau terjadi gangguan sementara. Silakan coba
          lagi atau kembali ke layar Kasir.
        </p>

        {error.digest ? (
          <p className="mt-3 rounded-lg bg-surface-tonal px-3 py-1 font-mono text-xs text-ink-muted">
            Kode: {error.digest}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Button variant="primary" onClick={reset} className="rounded-full">
            <RotateCcw className="size-4" aria-hidden="true" />
            Coba Lagi
          </Button>
          <Link
            href="/kasir"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-strong bg-surface px-5 text-sm font-medium text-ink-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-primary"
          >
            Kembali ke Kasir
          </Link>
        </div>
      </div>
    </div>
  );
}
