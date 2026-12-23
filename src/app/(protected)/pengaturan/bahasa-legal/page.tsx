import { Badge } from "@/components/ui/badge";

export default function BahasaLegalPage() {
  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            Bahasa &amp; Legal
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Pilihan bahasa Indonesia / English, EULA, dan lisensi GNU AGPLv3.
          </p>
        </div>
        <Badge variant="primary">Target: M6 — Phase 2</Badge>
      </header>

      <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-sm/6 text-ink-secondary">
        Pengalih bahasa &amp; pembaca dokumen legal dijadwalkan pada{" "}
        <strong className="text-ink-primary">M6</strong>.
      </div>
    </section>
  );
}
