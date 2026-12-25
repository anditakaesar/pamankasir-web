"use client";

import { CheckCircle2, Loader2, MessageCircle, Printer } from "lucide-react";
import { useMemo, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useThermalPrinter } from "@/components/printer/printer-provider";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  formatThermalReceipt,
  getPaymentMethodLabel,
  type ReceiptFormatInput,
  type ReceiptTextLine,
} from "@/lib/pos/receipt-formatter";
import {
  formatOrderForWhatsApp,
  shareViaWhatsApp,
} from "@/lib/pos/whatsapp-formatter";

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

function subscribeNoop() {
  return () => {};
}

export function ReceiptPreviewModal({
  open,
  onClose,
  receiptInput,
  successBanner = false,
  closeLabel,
}: ReceiptPreviewModalProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const { printReceipt, isPrinting } = useThermalPrinter();
  const isMounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const receipt = useMemo(
    () => formatThermalReceipt({ ...receiptInput, language }),
    [receiptInput, language],
  );

  const displayOrderNumber =
    receiptInput.isSettled && receiptInput.orderNumber
      ? receiptInput.orderNumber
      : "DRAFT";

  const resolvedCloseLabel =
    closeLabel ?? (successBanner ? t("receipt.newOrder") : t("common.close"));

  const handlePrint = async () => {
    await printReceipt(receipt, () => {
      window.print();
    });
  };

  const handleShareWhatsApp = async () => {
    const text = formatOrderForWhatsApp({
      store: receiptInput.store,
      isSettled: receiptInput.isSettled,
      orderNumber: receiptInput.orderNumber,
      createdAt: receiptInput.createdAt,
      customerName: receiptInput.customerName,
      orderNote: receiptInput.orderNote,
      items: receiptInput.items,
      subtotalIdr: receiptInput.subtotalIdr,
      discountIdr: receiptInput.discountIdr,
      appliedCharges: receiptInput.appliedCharges,
      grandTotalIdr: receiptInput.grandTotalIdr,
      paymentMethod: receiptInput.paymentMethod,
      template: receiptInput.store.whatsappTemplate,
      language,
    });
    const result = await shareViaWhatsApp({
      text,
      channel: receiptInput.store.whatsappChannel ?? "WA_WEB",
    });
    if (result === "opened") {
      showToast(t("common.whatsappOpening"), "info");
    } else if (result === "copied") {
      showToast(t("common.whatsappCopied"), "success");
    } else {
      showToast(t("common.whatsappFailed"), "error");
    }
  };

  const successSubtitle =
    receiptInput.paymentMethod === "CASH" &&
    typeof receiptInput.changeDueIdr === "number"
      ? t("receipt.changeSubtitle", {
          amount: formatIdr(receiptInput.changeDueIdr),
        })
      : t("receipt.paidSubtitle", {
          method: getPaymentMethodLabel(
            receiptInput.paymentMethod ?? "CASH",
            language,
          ),
        });

  const headerContent = successBanner ? (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-success-bg text-success">
        <CheckCircle2 className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-bold text-ink-primary">
          {t("receipt.successTitle", { orderNumber: displayOrderNumber })}
        </h2>
        <p className="mt-0.5 text-sm font-medium text-success tabular-nums">
          {successSubtitle}
        </p>
      </div>
    </div>
  ) : (
    <div className="min-w-0">
      <h2 className="text-base font-bold text-ink-primary">
        {t("receipt.previewTitle", { orderNumber: displayOrderNumber })}
      </h2>
      <p className="mt-0.5 text-xs text-ink-secondary">
        {t("receipt.previewSubtitle", {
          status: receiptInput.isSettled
            ? t("common.paid").toUpperCase()
            : t("common.unsettled").toUpperCase(),
        })}
      </p>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        ariaLabel={t("receipt.previewAria")}
        headerContent={headerContent}
        className="max-w-[416px]"
        bodyClassName="p-0"
        footerClassName="flex-col items-stretch gap-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3"
        footer={
          <>
            <Button
              variant="outlined"
              onClick={handleShareWhatsApp}
              className="w-full justify-center border-[#16a34a]/35 text-[#15803d] hover:bg-[#f0fdf4]"
            >
              <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>{t("common.whatsappShare")}</span>
            </Button>

            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="outlined" onClick={onClose} className="w-full">
                {resolvedCloseLabel}
              </Button>
              <Button
                variant="primary"
                onClick={() => void handlePrint()}
                disabled={isPrinting}
                className="w-full"
              >
                {isPrinting ? (
                  <Loader2
                    className="size-4 shrink-0 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Printer className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isPrinting ? t("printer.printing") : t("receipt.print")}
                </span>
              </Button>
            </div>
          </>
        }
      >
        <div className="flex justify-center bg-surface-tonal px-4 py-6">
          <div
            aria-label={t("receipt.previewAria")}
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

      {open && isMounted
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
