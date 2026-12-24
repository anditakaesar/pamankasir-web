"use client";

import { Bluetooth, CheckCircle2, Info, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { ReceiptTextLine } from "@/lib/pos/receipt-formatter";
import { formatTestPrintReceipt } from "@/lib/settings/test-print";
import type { StoreProfileDto } from "@/lib/settings/types";

const STATIC_PREVIEW_TIME = "2026-12-23T09:41:00+07:00";

function renderLines(
  lines: ReceiptTextLine[],
  keyPrefix: string,
  monochromePrint = false,
) {
  return lines.map((line, idx) => (
    <div
      key={`${keyPrefix}-${idx}`}
      className={cn(
        "whitespace-pre",
        line.tone === "bold" && "font-bold",
        monochromePrint
          ? "text-black"
          : line.tone === "muted"
            ? "text-ink-secondary"
            : "text-[#111827]",
      )}
    >
      {line.text || " "}
    </div>
  ));
}

export interface PrinterBrowserWorkspaceProps {
  store: StoreProfileDto;
}

export function PrinterBrowserWorkspace({
  store,
}: PrinterBrowserWorkspaceProps) {
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const [printTimestamp, setPrintTimestamp] = useState<string | null>(null);

  const previewReceipt = useMemo(
    () =>
      formatTestPrintReceipt({
        storeName: store.name,
        address: store.address,
        phone: store.phone,
        printedAt: printTimestamp ?? STATIC_PREVIEW_TIME,
        language,
      }),
    [store.name, store.address, store.phone, printTimestamp, language],
  );

  const handleTestPrint = () => {
    setPrintTimestamp(new Date().toISOString());
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  return (
    <>
      <div className="flex h-full flex-col md:block md:h-auto">
        <MobileTopBar
          title={t("nav.settingsPrinter")}
          backHref="/pengaturan"
          backLabel={t("common.backToSettings")}
        />

        <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:max-w-5xl md:gap-5 md:overflow-visible md:p-0">
          <header className="hidden md:block">
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              {t("nav.settingsPrinter")}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {t("printer.subtitle")}
            </p>
          </header>

          {/* Active Mode Card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-primary bg-surface p-4 md:p-5">
            <div className="flex min-w-0 flex-1 items-start gap-3.5 md:gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-active-pill text-primary">
                <Printer className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-ink-primary">
                    {isEn
                      ? "Browser Print (58mm Thermal)"
                      : "Cetak Browser (Thermal 58mm)"}
                  </h3>
                  <Badge variant="success">{t("common.active")}</Badge>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                  {isEn
                    ? "58mm paper • 32 columns • Compatible with all browsers including iPadOS Safari & Android Chrome."
                    : "Format kertas 58mm • 32 kolom • Kompatibel di semua browser termasuk iPadOS Safari & Android Chrome."}
                </p>
              </div>
            </div>

            <Button
              variant="primary"
              onClick={handleTestPrint}
              className="hidden shrink-0 rounded-full px-6 md:inline-flex"
            >
              <Printer className="size-4" aria-hidden="true" />
              {t("printer.testPrint")}
            </Button>
          </div>

          {/* Setup Guide + Live Calibration Preview */}
          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-border-subtle bg-surface p-5">
                <h3 className="text-sm font-bold text-ink-primary">
                  Panduan Dialog Cetak Browser
                </h3>
                <p className="mt-1 text-xs text-ink-secondary">
                  Saat dialog cetak terbuka pada Chrome, Edge, atau Safari,
                  pastikan pengaturan berikut agar lebar 32 kolom tercetak pas:
                </p>

                <ul className="mt-4 flex flex-col gap-2.5 text-sm text-ink-primary">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Ukuran kertas:</strong> pilih <code>58mm</code> /{" "}
                      <code>Roll 58</code> (sesuai driver printer thermal).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Margin:</strong> atur ke{" "}
                      <strong>Tidak ada / None</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Header &amp; footer:</strong> nonaktifkan agar URL
                      dan tanggal browser tidak ikut tercetak.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Skala:</strong> gunakan <strong>100%</strong>{" "}
                      (default) agar garis penggaris 32 karakter tidak
                      terpotong.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Phase 2 Roadmap Notice */}
              <div className="flex items-start gap-3.5 rounded-2xl border border-border-subtle bg-surface-subtle p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-tonal text-ink-secondary">
                  <Bluetooth className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Web Bluetooth &amp; WebUSB ESC/POS
                    </h3>
                    <Badge variant="neutral">Phase 2 • Segera Hadir</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    Koneksi langsung ke printer thermal 58mm tanpa dialog cetak
                    browser (khusus Chromium melalui HTTPS) dijadwalkan pada
                    Milestone 8. Cetak browser 58mm tetap tersedia sebagai opsi
                    utama yang universal.
                  </p>
                </div>
              </div>
            </div>

            {/* 58mm Test Strip Preview */}
            <div className="rounded-2xl border border-border-subtle bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold tracking-wider text-ink-secondary uppercase">
                  Pratinjau Struk Uji 58mm
                </p>
                <Info className="size-4 text-ink-muted" aria-hidden="true" />
              </div>
              <div className="mt-3 flex justify-center rounded-xl bg-slate-100 px-3 py-5">
                <div
                  aria-label="Pratinjau struk uji thermal 58mm"
                  className="w-[248px] rounded-sm border border-border-subtle bg-white px-4 py-4 font-mono text-[10.5px] leading-[1.45] text-[#111827] shadow-xs"
                >
                  {renderLines(previewReceipt.lines, "preview")}
                </div>
              </div>
            </div>
          </div>
        </section>

        <MobileActionBar>
          <Button
            variant="primary"
            size="lg"
            onClick={handleTestPrint}
            className="w-full rounded-full"
          >
            <Printer className="size-4" aria-hidden="true" />
            {t("printer.testPrint")}
          </Button>
        </MobileActionBar>
      </div>

      {typeof document !== "undefined"
        ? createPortal(
            <div data-print-receipt aria-hidden="true">
              {renderLines(previewReceipt.lines, "print", true)}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
