import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { RouteStub } from "@/components/layout/route-stub";

export default function PembayaranStubPage() {
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-border-subtle bg-surface px-6 py-3">
        <Link
          href="/kasir"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke Kasir
        </Link>
      </div>

      <div className="min-h-0 flex-1">
        <RouteStub
          title="Pembayaran"
          description="Ringkasan pesanan, keypad tunai, QRIS/Kartu, dan pratinjau struk thermal 58mm. Tiket aktif Anda tetap tersimpan di sesi ini."
          milestone="M3 — Checkout, 58mm Print & Orders"
        />
      </div>
    </div>
  );
}
