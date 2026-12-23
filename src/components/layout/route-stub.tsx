import { Badge } from "@/components/ui/badge";

export interface RouteStubProps {
  title: string;
  description: string;
  milestone: string;
}

export function RouteStub({ title, description, milestone }: RouteStubProps) {
  return (
    <section className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            {title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{description}</p>
        </div>
        <Badge variant="primary">Target: {milestone}</Badge>
      </header>

      <div className="flex max-w-2xl flex-col gap-2 rounded-2xl border border-dashed border-border-strong bg-surface p-6">
        <p className="text-sm font-semibold text-ink-primary">
          Kerangka navigasi siap digunakan
        </p>
        <p className="text-sm/6 text-ink-secondary">
          Halaman ini akan diisi pada <strong>{milestone}</strong>. Autentikasi,
          token desain M3 Teal, dan struktur Prisma v6 telah terpasang.
        </p>
      </div>
    </section>
  );
}
