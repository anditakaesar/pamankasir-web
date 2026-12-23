import { Badge } from "@/components/ui/badge";

export default function PrinterPage() {
  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            Printer 58mm
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Pengaturan cetak browser 58mm (32 kolom) dan cetak uji struk.
          </p>
        </div>
        <Badge variant="primary">Target: M5 / M8</Badge>
      </header>

      <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-sm/6 text-ink-secondary">
        Cetak browser 58mm hadir di{" "}
        <strong className="text-ink-primary">M5</strong>; Web Bluetooth / WebUSB
        ESC/POS langsung menyusul di{" "}
        <strong className="text-ink-primary">M8</strong>.
      </div>
    </section>
  );
}
