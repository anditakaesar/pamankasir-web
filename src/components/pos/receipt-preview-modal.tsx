"use client";

import { CheckCircle2, MessageCircle, Printer } from "lucide-react";
import { useMemo } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn, formatIdr } from "@/lib/format";
import {
  formatThermalReceipt,
  getPaymentMethodLabel,
  type ReceiptFormatInput,
  type ReceiptTextLine,
} from "@/lib/pos/receipt-formatter";

export interface ReceiptPreviewModalProps {
  open: boolean;
  onClose: () => void;
  receiptInput: ReceiptFormatInput;
  /** Shows the green post-payment confirmation header and "Pesanan Baru" CTA. */
  successBanner?: boolean;
  /** Optional override for the secondary dismiss label. */
  closeLabel?: string;
}

function renderReceiptLines(
  lines: ReceiptTextLine[],
  sectionKey: string,
  monochromePrint = false,
) {
  return lines.map((line, idx) => (
    <div
      key={`${sectionKey}-${idx}`}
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

export function ReceiptPreviewModal({
  open,
  onClose,
  receiptInput,
  successBanner = false,
  closeLabel,
}: ReceiptPreviewModalProps) {
  const receipt = useMemo(
    () => formatThermalReceipt(receiptInput),
    [receiptInput],
  );

  const displayOrderNumber =
    receiptInput.isSettled && receiptInput.orderNumber
      ? receiptInput.orderNumber
      : "DRAFT";

  const resolvedCloseLabel =
    closeLabel ?? (successBanner ? "Pesanan Baru" : "Tutup");

  const handlePrint = () => {
    window.print();
  };

  const successSubtitle =
    receiptInput.paymentMethod === "CASH" &&
    typeof receiptInput.changeDueIdr === "number"
      ? `Kembalian ${formatIdr(receiptInput.changeDueIdr)}`
      : `Lunas • ${getPaymentMethodLabel(receiptInput.paymentMethod ?? "CASH")}`;

  const headerContent = successBanner ? (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-success-bg text-success">
        <CheckCircle2 className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-bold text-ink-primary">
          Pembayaran Berhasil • {displayOrderNumber}
        </h2>
        <p className="mt-0.5 text-sm font-medium text-success tabular-nums">
          {successSubtitle}
        </p>
      </div>
    </div>
  ) : (
    <div className="min-w-0">
      <h2 className="text-base font-bold text-ink-primary">
        Pratinjau Struk • {displayOrderNumber}
      </h2>
      <p className="mt-0.5 text-xs text-ink-secondary">
        {receiptInput.isSettled ? "LUNAS" : "BELUM LUNAS"} • Thermal 58mm (32
        kolom)
      </p>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        headerContent={headerContent}
        className="max-w-[416px]"
        bodyClassName="p-0"
        footerClassName="flex-col items-stretch gap-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3"
        footer={
          <>
            <Button
              variant="outlined"
              disabled
              className="hidden w-full justify-center text-ink-muted md:inline-flex"
            >
              <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>Bagikan via WhatsApp (Segera Hadir)</span>
            </Button>

            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="outlined" onClick={onClose} className="w-full">
                {resolvedCloseLabel}
              </Button>
              <Button
                variant="primary"
                onClick={handlePrint}
                className="w-full"
              >
                <Printer className="size-4 shrink-0" aria-hidden="true" />
                <span>Cetak Struk</span>
              </Button>
            </div>
          </>
        }
      >
        <div className="flex justify-center bg-slate-100 px-4 py-6">
          <div
            aria-label="Pratinjau struk thermal 58mm"
            className="w-[248px] rounded-sm border border-border-subtle bg-white px-4 py-5 font-mono text-[11px] leading-[1.45] text-[#111827] shadow-sm"
          >
            {renderReceiptLines(receipt.headerLines, "hdr")}
            {renderReceiptLines(receipt.statusLines, "sts")}
            {renderReceiptLines(receipt.metaLines, "meta")}
            {renderReceiptLines(receipt.itemLines, "itm")}
            {renderReceiptLines(receipt.totalLines, "tot")}
            {renderReceiptLines(receipt.footerLines, "ftr")}
          </div>
        </div>
      </Modal>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div data-print-receipt aria-hidden="true">
              {renderReceiptLines(receipt.headerLines, "p-hdr", true)}
              {renderReceiptLines(receipt.statusLines, "p-sts", true)}
              {renderReceiptLines(receipt.metaLines, "p-meta", true)}
              {renderReceiptLines(receipt.itemLines, "p-itm", true)}
              {renderReceiptLines(receipt.totalLines, "p-tot", true)}
              {renderReceiptLines(receipt.footerLines, "p-ftr", true)}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
