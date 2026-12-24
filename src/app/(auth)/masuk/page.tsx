import { Printer, Receipt, Store, TabletSmartphone } from "lucide-react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { auth } from "@/lib/auth";
import { APP_VERSION_LABEL } from "@/lib/version";

const HERO_FEATURES = [
  {
    icon: TabletSmartphone,
    title: "Kasir Layar Sentuh Responsif",
    description: "Pilih menu, varian, dan jumlah lebih cepat di layar sentuh.",
  },
  {
    icon: Receipt,
    title: "Pajak, Layanan & Multi-Pembayaran",
    description:
      "Dukung Tunai, QRIS, Kartu, PB1, dan hitung kembalian otomatis.",
  },
  {
    icon: Printer,
    title: "Riwayat Pesanan & Cetak Struk Instan",
    description: "Pantau omzet harian dan cetak ulang struk 58mm kapan saja.",
  },
];

const PORTRAIT_PILLS = [
  "Layar Sentuh 44px+",
  "Tunai, QRIS & Kartu",
  "Struk 58mm & WhatsApp",
];

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  if (session?.user?.id && session.user.storeId) {
    redirect("/kasir");
  }

  const { callbackUrl } = await searchParams;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      {/* Desktop / Tablet Landscape Brand Hero (01. Masuk) */}
      <aside className="hidden flex-col justify-between bg-primary p-10 text-white lg:flex lg:w-[560px] lg:shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-white/15">
            <Store className="size-6 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Paman Kasir</p>
            <p className="text-xs text-white/80">
              Sistem Kasir Web &amp; Tablet
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="inline-flex w-fit items-center rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white">
            POS Modern untuk F&amp;B &amp; Retail
          </div>

          <div className="flex flex-col gap-3">
            <h1 className="text-3xl/tight font-bold tracking-tight">
              Kelola transaksi kasir lebih cepat dan rapi.
            </h1>
            <p className="text-sm/6 text-white/85">
              Dirancang khusus untuk layar sentuh tablet dan desktop — dari
              pencatatan pesanan hingga cetak struk dalam hitungan detik.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {HERO_FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-2xl bg-white/10 p-4 backdrop-blur-xs"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="size-5 text-white" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs/5 text-white/80">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-white/75">
          © 2026 Paman Kasir &nbsp;|&nbsp; Bahasa Indonesia •{" "}
          {APP_VERSION_LABEL}
        </p>
      </aside>

      {/* Mobile Brand Hero (M01) */}
      <header className="flex h-[186px] flex-col items-center justify-center gap-2 bg-primary px-6 pb-6 text-center text-white md:hidden">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-white/15">
          <Store className="size-6 text-white" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Paman Kasir</h1>
        <p className="text-xs text-white/85">
          Kasir POS modern untuk UMKM &amp; kedai kopi
        </p>
      </header>

      {/* Tablet Portrait Brand Banner (16. Masuk Portrait) */}
      <header className="hidden flex-col gap-5 bg-primary px-8 py-8 text-white md:flex lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-white/15">
            <Store className="size-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">Paman Kasir</p>
            <p className="text-xs text-white/80">
              Sistem Kasir Web &amp; Tablet
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-2xl/tight font-bold tracking-tight">
            Kelola transaksi kasir lebih cepat dan rapi.
          </h1>
          <p className="text-sm/5 text-white/85">
            Dirancang untuk layar sentuh tablet &amp; desktop — dari pilih menu
            hingga cetak struk thermal 58mm.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PORTRAIT_PILLS.map((pill) => (
            <span
              key={pill}
              className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white"
            >
              {pill}
            </span>
          ))}
        </div>
      </header>

      {/* Centered / Overlapping Login Card */}
      <main className="flex flex-1 flex-col items-center justify-start px-4 pb-8 md:justify-center md:p-10">
        <section
          aria-labelledby="masuk-heading"
          className="-mt-6 flex w-full max-w-[480px] flex-col gap-5 rounded-3xl border border-border-subtle bg-surface p-6 shadow-sm md:mt-0 md:gap-6 md:p-8 lg:max-w-[448px]"
        >
          <div className="flex flex-col gap-1.5">
            <h2
              id="masuk-heading"
              className="text-xl font-bold tracking-tight text-ink-primary md:text-2xl"
            >
              <span className="md:hidden">Masuk ke Kasir</span>
              <span className="hidden md:inline">Selamat Datang</span>
            </h2>
            <p className="text-sm text-ink-secondary">
              Masuk untuk membuka kasir toko Anda.
            </p>
          </div>

          <LoginForm callbackUrl={callbackUrl} />
        </section>

        <p className="mt-6 text-center text-xs text-ink-muted md:hidden">
          Paman Kasir {APP_VERSION_LABEL} • Mode Web &amp; Mobile
        </p>

        <p className="mt-6 hidden text-center text-xs text-ink-muted md:block lg:hidden">
          © 2026 Paman Kasir • {APP_VERSION_LABEL} • Bahasa Indonesia
        </p>
      </main>
    </div>
  );
}
