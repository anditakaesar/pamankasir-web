import { formatIdr } from "../format";
import { formatChargeRowLabel } from "./pricing";
import type {
  AppLanguage,
  AppliedChargeLine,
  PosOrderType,
  PosPaymentMethod,
  WhatsappChannel,
} from "./types";
import { formatWibReceiptDateTime } from "./wib-date";

export const RECEIPT_COLS = 32;

export type ReceiptLineTone = "normal" | "bold" | "muted";

export interface ReceiptTextLine {
  text: string;
  tone: ReceiptLineTone;
}

export interface ReceiptFormatItem {
  qty: number;
  name: string;
  variantSummary?: string;
  itemNote?: string;
  lineTotalIdr: number;
}

export interface ReceiptFormatInput {
  store: {
    name: string;
    address?: string;
    phone?: string;
    whatsappChannel?: WhatsappChannel;
    whatsappTemplate?: string;
  };
  isSettled: boolean;
  orderNumber?: string;
  createdAt: Date | string;
  orderType: PosOrderType;
  customerName?: string;
  orderNote?: string;
  items: ReceiptFormatItem[];
  subtotalIdr: number;
  discountIdr: number;
  appliedCharges: Pick<
    AppliedChargeLine,
    "name" | "pricingType" | "rateOrValue" | "amountIdr"
  >[];
  grandTotalIdr: number;
  paymentMethod?: PosPaymentMethod;
  cashReceivedIdr?: number | null;
  changeDueIdr?: number | null;
  language?: AppLanguage;
}

export interface ThermalReceiptBlock {
  headerLines: ReceiptTextLine[];
  statusLines: ReceiptTextLine[];
  metaLines: ReceiptTextLine[];
  itemLines: ReceiptTextLine[];
  totalLines: ReceiptTextLine[];
  footerLines: ReceiptTextLine[];
  allLines: string[];
  plainText: string;
}

export function getOrderTypeLabel(
  orderType: PosOrderType,
  language: AppLanguage = "ID",
): string {
  if (language === "EN") {
    return orderType === "DINE_IN" ? "Dine In" : "Takeaway";
  }
  return orderType === "DINE_IN" ? "Makan di Tempat" : "Bawa Pulang";
}

export function getPaymentMethodLabel(
  paymentMethod: PosPaymentMethod,
  language: AppLanguage = "ID",
): string {
  switch (paymentMethod) {
    case "CASH":
      return language === "EN" ? "Cash" : "Tunai";
    case "QRIS":
      return "QRIS";
    case "CARD":
      return language === "EN" ? "Card" : "Kartu";
  }
}

export function repeatChar(char: string, width = RECEIPT_COLS): string {
  return char.repeat(Math.max(0, width));
}

export function centerLine(text: string, width = RECEIPT_COLS): string {
  const clean = text.trim();
  if (clean.length >= width) {
    return clean.slice(0, width);
  }
  const leftPad = Math.floor((width - clean.length) / 2);
  const rightPad = width - clean.length - leftPad;
  return `${" ".repeat(leftPad)}${clean}${" ".repeat(rightPad)}`;
}

export function wrapLines(text: string, width = RECEIPT_COLS): string[] {
  const safeWidth = Math.max(1, width);
  const normalized = text.trim().replace(/\s+/g, " ");
  if (!normalized) return [];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (word.length > safeWidth) {
      if (current) {
        lines.push(current);
        current = "";
      }
      for (let i = 0; i < word.length; i += safeWidth) {
        lines.push(word.slice(i, i + safeWidth));
      }
      continue;
    }

    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= safeWidth) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

/**
 * Formats a left/right pair into one exact-width line, truncating left text if
 * the combined length exceeds `width`.
 */
export function twoColLine(
  left: string,
  right: string,
  width = RECEIPT_COLS,
): string {
  const safeRight = right.trim().slice(0, width);
  const maxLeft = width - safeRight.length - 1;

  if (maxLeft <= 0) {
    return safeRight;
  }

  const cleanLeft = left.trim().replace(/\s+/g, " ");
  const truncatedLeft =
    cleanLeft.length > maxLeft ? cleanLeft.slice(0, maxLeft) : cleanLeft;
  const gap = width - truncatedLeft.length - safeRight.length;

  return `${truncatedLeft}${" ".repeat(Math.max(1, gap))}${safeRight}`;
}

function twoColWrapped(
  left: string,
  right: string,
  tone: ReceiptLineTone = "normal",
  width = RECEIPT_COLS,
): ReceiptTextLine[] {
  const safeRight = right.trim();
  const maxFirstLeft = width - safeRight.length - 1;
  const cleanLeft = left.trim().replace(/\s+/g, " ");

  if (maxFirstLeft <= 0) {
    return [
      ...wrapLines(cleanLeft, width).map((text) => ({ text, tone })),
      { text: safeRight.slice(0, width).padStart(width), tone },
    ];
  }

  if (cleanLeft.length <= maxFirstLeft) {
    return [{ text: twoColLine(cleanLeft, safeRight, width), tone }];
  }

  const wrappedLeft = wrapLines(cleanLeft, width);
  if (wrappedLeft.length === 0) {
    return [{ text: safeRight.padStart(width), tone }];
  }

  const lines: ReceiptTextLine[] = wrappedLeft.slice(0, -1).map((text) => ({
    text,
    tone,
  }));
  const lastLeft = wrappedLeft[wrappedLeft.length - 1];

  if (lastLeft.length + 1 + safeRight.length <= width) {
    lines.push({ text: twoColLine(lastLeft, safeRight, width), tone });
  } else {
    lines.push({ text: lastLeft, tone });
    lines.push({ text: safeRight.padStart(width), tone });
  }

  return lines;
}

function pushIndentedWrapped(
  target: ReceiptTextLine[],
  text: string,
  indent = "  ",
  tone: ReceiptLineTone = "muted",
  width = RECEIPT_COLS,
) {
  const innerWidth = Math.max(1, width - indent.length);
  for (const line of wrapLines(text, innerWidth)) {
    target.push({ text: `${indent}${line}`, tone });
  }
}

export function formatThermalReceipt(
  input: ReceiptFormatInput,
): ThermalReceiptBlock {
  const lang: AppLanguage = input.language ?? "ID";
  const isEn = lang === "EN";
  const dividerEq = repeatChar("=", RECEIPT_COLS);
  const dividerDash = repeatChar("-", RECEIPT_COLS);

  // Header
  const headerLines: ReceiptTextLine[] = [];
  const storeName = (input.store.name.trim() || "PAMAN KASIR").toUpperCase();
  for (const line of wrapLines(storeName, RECEIPT_COLS)) {
    headerLines.push({ text: centerLine(line, RECEIPT_COLS), tone: "bold" });
  }
  if (input.store.address?.trim()) {
    for (const line of wrapLines(input.store.address, RECEIPT_COLS)) {
      headerLines.push({ text: centerLine(line, RECEIPT_COLS), tone: "muted" });
    }
  }
  if (input.store.phone?.trim()) {
    for (const line of wrapLines(input.store.phone, RECEIPT_COLS)) {
      headerLines.push({ text: centerLine(line, RECEIPT_COLS), tone: "muted" });
    }
  }

  // Status banner
  const statusText = input.isSettled
    ? `${isEn ? "PAID" : "LUNAS"} • ${getPaymentMethodLabel(input.paymentMethod ?? "CASH", lang)}`
    : isEn
      ? "*** UNSETTLED ***"
      : "*** BELUM LUNAS ***";
  const statusLines: ReceiptTextLine[] = [
    { text: dividerEq, tone: "normal" },
    { text: centerLine(statusText, RECEIPT_COLS), tone: "bold" },
    { text: dividerDash, tone: "normal" },
  ];

  // Metadata (exact M3.1: No, Tgl/Date, Tipe/Type, optional Plgn/Cust)
  const metaLines: ReceiptTextLine[] = [
    {
      text: twoColLine(
        "No",
        input.isSettled && input.orderNumber?.trim()
          ? input.orderNumber.trim()
          : "DRAFT",
      ),
      tone: "normal",
    },
    {
      text: twoColLine(
        isEn ? "Date" : "Tgl",
        formatWibReceiptDateTime(input.createdAt),
      ),
      tone: "normal",
    },
    {
      text: twoColLine(
        isEn ? "Type" : "Tipe",
        getOrderTypeLabel(input.orderType, lang),
      ),
      tone: "normal",
    },
  ];

  if (input.customerName?.trim()) {
    metaLines.push(
      ...twoColWrapped(
        isEn ? "Cust" : "Plgn",
        input.customerName.trim(),
        "normal",
      ),
    );
  }
  metaLines.push({ text: dividerDash, tone: "normal" });

  // Items
  const noteWord = isEn ? "Note" : "Catatan";
  const itemLines: ReceiptTextLine[] = [];
  for (const item of input.items) {
    itemLines.push(
      ...twoColWrapped(
        `${item.qty}x ${item.name}`,
        formatIdr(item.lineTotalIdr),
        "normal",
      ),
    );
    if (item.variantSummary?.trim()) {
      pushIndentedWrapped(itemLines, item.variantSummary, "  ", "muted");
    }
    if (item.itemNote?.trim()) {
      pushIndentedWrapped(
        itemLines,
        `${noteWord}: ${item.itemNote}`,
        "  ",
        "muted",
      );
    }
  }

  if (input.orderNote?.trim()) {
    itemLines.push({ text: dividerDash, tone: "normal" });
    for (const line of wrapLines(
      `${noteWord}: ${input.orderNote.trim()}`,
      RECEIPT_COLS,
    )) {
      itemLines.push({ text: line, tone: "muted" });
    }
  }

  itemLines.push({ text: dividerDash, tone: "normal" });

  // Totals
  const totalQty = input.items.reduce((sum, item) => sum + item.qty, 0);
  const totalLines: ReceiptTextLine[] = [
    ...twoColWrapped(
      isEn ? `Subtotal (${totalQty} items)` : `Subtotal (${totalQty} item)`,
      formatIdr(input.subtotalIdr),
      "normal",
    ),
  ];

  if (input.discountIdr > 0) {
    totalLines.push(
      ...twoColWrapped(
        isEn ? "Discount" : "Diskon",
        `-${formatIdr(input.discountIdr)}`,
        "normal",
      ),
    );
  }

  for (const charge of input.appliedCharges) {
    const label = formatChargeRowLabel({
      chargeId: "",
      name: charge.name,
      pricingType: charge.pricingType,
      rateOrValue: charge.rateOrValue,
      amountIdr: charge.amountIdr,
    });
    totalLines.push(
      ...twoColWrapped(label, formatIdr(charge.amountIdr), "normal"),
    );
  }

  totalLines.push({ text: dividerEq, tone: "normal" });
  totalLines.push({
    text: twoColLine("TOTAL", formatIdr(input.grandTotalIdr)),
    tone: "bold",
  });

  if (
    input.isSettled &&
    input.paymentMethod === "CASH" &&
    typeof input.cashReceivedIdr === "number"
  ) {
    const changeDue =
      typeof input.changeDueIdr === "number"
        ? input.changeDueIdr
        : Math.max(0, input.cashReceivedIdr - input.grandTotalIdr);
    totalLines.push({
      text: twoColLine(
        isEn ? "Cash Received" : "Tunai Diterima",
        formatIdr(input.cashReceivedIdr),
      ),
      tone: "normal",
    });
    totalLines.push({
      text: twoColLine(isEn ? "Change" : "Kembalian", formatIdr(changeDue)),
      tone: "normal",
    });
  }

  // Footer
  const footerLines: ReceiptTextLine[] = [
    { text: dividerDash, tone: "normal" },
    {
      text: centerLine(
        isEn ? "Thank you for your visit" : "Terima kasih atas kunjungan Anda",
        RECEIPT_COLS,
      ),
      tone: "muted",
    },
    { text: centerLine("by PamanKasir", RECEIPT_COLS), tone: "muted" },
  ];

  const allLines = [
    ...headerLines,
    ...statusLines,
    ...metaLines,
    ...itemLines,
    ...totalLines,
    ...footerLines,
  ].map((l) => l.text);

  return {
    headerLines,
    statusLines,
    metaLines,
    itemLines,
    totalLines,
    footerLines,
    allLines,
    plainText: allLines.join("\n"),
  };
}
