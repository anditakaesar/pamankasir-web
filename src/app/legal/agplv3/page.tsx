import type { Metadata } from "next";
import { AGPLV3_TEXT } from "@/lib/legal/agplv3";
import { APP_VERSION_LABEL } from "@/lib/version";

export const metadata: Metadata = {
  title: "GNU AGPLv3 — Paman Kasir Web",
};

export default function Agplv3Page() {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-8 md:px-8 md:py-12">
      <article className="mx-auto max-w-4xl rounded-2xl border border-border-subtle bg-surface p-6 shadow-xs md:p-10">
        <header className="mb-6 border-b border-border-subtle pb-4">
          <h1 className="text-xl font-bold text-ink-primary md:text-2xl">
            GNU Affero General Public License v3.0 (AGPLv3)
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Paman Kasir Web {APP_VERSION_LABEL} • © 2026 Andita Fahmi
          </p>
        </header>

        <pre className="font-mono text-[13px]/relaxed break-words whitespace-pre-wrap text-ink-primary md:text-sm/relaxed">
          {AGPLV3_TEXT}
        </pre>
      </article>
    </main>
  );
}
