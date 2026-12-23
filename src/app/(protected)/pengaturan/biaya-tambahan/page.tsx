import { Badge } from "@/components/ui/badge";

export default function BiayaTambahanPage() {
  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            Biaya Tambahan
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Konfigurasi pajak (PB1), biaya layanan, kemasan, dan ongkir.
          </p>
        </div>
        <Badge variant="primary">Target: M5 — Settings Core</Badge>
      </header>

      <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-sm/6 text-ink-secondary">
        CRUD aturan biaya tambahan akan diimplementasikan pada{" "}
        <strong className="text-ink-primary">M5 — Settings Core</strong>.
      </div>
    </section>
  );
}
