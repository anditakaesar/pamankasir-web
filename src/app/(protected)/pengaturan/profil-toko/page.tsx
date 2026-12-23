import { Badge } from "@/components/ui/badge";

function SettingsStub({
  title,
  description,
  milestone,
}: {
  title: string;
  description: string;
  milestone: string;
}) {
  return (
    <section className="flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">{description}</p>
        </div>
        <Badge variant="primary">Target: {milestone}</Badge>
      </header>

      <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-sm/6 text-ink-secondary">
        Formulir pengaturan ini akan diimplementasikan pada{" "}
        <strong className="text-ink-primary">{milestone}</strong>.
      </div>
    </section>
  );
}

export default function ProfilTokoPage() {
  return (
    <SettingsStub
      title="Profil Toko"
      description="Nama toko, alamat, nomor telepon, serta pratinjau header kasir & struk 58mm."
      milestone="M5 — Settings Core"
    />
  );
}
