import { formatIdr } from "../format";
import { formatChargeRowLabel } from "./pricing";
import type {
  AppLanguage,
  AppliedChargeLine,
  PosOrderType,
  PosPaymentMethod,
  PosPricingMode,
  PosWeightUnit,
  WhatsappChannel,
} from "./types";
import { formatWeightRateLine } from "./weight";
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
  pricingMode?: PosPricingMode;
  weightUnit?: PosWeightUnit | null;
  weightGrams?: number | null;
  unitPriceIdr?: number;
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
  orderStatus?: "OPEN" | "PAID" | "VOID";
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
  paymentMethod?: PosPaymentMethod | null;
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
  paymentMethod: PosPaymentMethod | null | undefined,
  language: AppLanguage = "ID",
): string {
  switch (paymentMethod) {
    case "CASH":
      return language === "EN" ? "Cash" : "Tunai";
    case "QRIS":
      return "QRIS";
    case "CARD":
      return language === "EN" ? "Card" : "Kartu";
    default:
      return language === "EN" ? "Unpaid" : "Belum dibayar";
  }
}

/**
 * Strips ASCII control characters (including ESC/GS sequences) and collapses
 * whitespace so both HTML previews and downstream ESC/POS printers stay clean.
 */
export function sanitizeReceiptText(text: string): string {
  return text
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toCodePoints(text: string): string[] {
  return Array.from(text);
}

function sliceCodePoints(text: string, start: number, end?: number): string {
  return toCodePoints(text).slice(start, end).join("");
}

function codePointLength(text: string): number {
  return toCodePoints(text).length;
}

export function repeatChar(char: string, width = RECEIPT_COLS): string {
  return char.repeat(Math.max(0, width));
}

export function centerLine(text: string, width = RECEIPT_COLS): string {
  const clean = sanitizeReceiptText(text);
  const len = codePointLength(clean);
  if (len >= width) {
    return sliceCodePoints(clean, 0, width);
  }
  const leftPad = Math.floor((width - len) / 2);
  const rightPad = width - len - leftPad;
  return `${" ".repeat(leftPad)}${clean}${" ".repeat(rightPad)}`;
}

export function wrapLines(text: string, width = RECEIPT_COLS): string[] {
  const safeWidth = Math.max(1, width);
  const normalized = sanitizeReceiptText(text);
  if (!normalized) return [];

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";
  let currentLen = 0;

  for (const word of words) {
    const wordPoints = toCodePoints(word);
    const wordLen = wordPoints.length;

    if (wordLen > safeWidth) {
      if (current) {
        lines.push(current);
        current = "";
        currentLen = 0;
      }
      for (let i = 0; i < wordLen; i += safeWidth) {
        lines.push(wordPoints.slice(i, i + safeWidth).join(""));
      }
      continue;
    }

    if (!current) {
      current = word;
      currentLen = wordLen;
    } else if (currentLen + 1 + wordLen <= safeWidth) {
      current = `${current} ${word}`;
      currentLen += 1 + wordLen;
    } else {
      lines.push(current);
      current = word;
      currentLen = wordLen;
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
  const safeRight = sliceCodePoints(sanitizeReceiptText(right), 0, width);
  const rightLen = codePointLength(safeRight);
  const maxLeft = width - rightLen - 1;

  if (maxLeft <= 0) {
    return safeRight;
  }

  const cleanLeft = sanitizeReceiptText(left);
  const truncatedLeft =
    codePointLength(cleanLeft) > maxLeft
      ? sliceCodePoints(cleanLeft, 0, maxLeft)
      : cleanLeft;
  const gap = width - codePointLength(truncatedLeft) - rightLen;

  return `${truncatedLeft}${" ".repeat(Math.max(1, gap))}${safeRight}`;
}

function twoColWrapped(
  left: string,
  right: string,
  tone: ReceiptLineTone = "normal",
  width = RECEIPT_COLS,
): ReceiptTextLine[] {
  const safeRight = sanitizeReceiptText(right);
  const rightLen = codePointLength(safeRight);
  const maxFirstLeft = width - rightLen - 1;
  const cleanLeft = sanitizeReceiptText(left);

  if (maxFirstLeft <= 0) {
    const truncatedRight = sliceCodePoints(safeRight, 0, width);
    return [
      ...wrapLines(cleanLeft, width).map((text) => ({ text, tone })),
      {
        text: `${" ".repeat(Math.max(0, width - codePointLength(truncatedRight)))}${truncatedRight}`,
        tone,
      },
    ];
  }

  if (codePointLength(cleanLeft) <= maxFirstLeft) {
    return [{ text: twoColLine(cleanLeft, safeRight, width), tone }];
  }

  const wrappedLeft = wrapLines(cleanLeft, width);
  if (wrappedLeft.length === 0) {
    return [
      {
        text: `${" ".repeat(Math.max(0, width - rightLen))}${safeRight}`,
        tone,
      },
    ];
  }

  const lines: ReceiptTextLine[] = wrappedLeft.slice(0, -1).map((text) => ({
    text,
    tone,
  }));
  const lastLeft = wrappedLeft[wrappedLeft.length - 1];

  if (codePointLength(lastLeft) + 1 + rightLen <= width) {
    lines.push({ text: twoColLine(lastLeft, safeRight, width), tone });
  } else {
    lines.push({ text: lastLeft, tone });
    lines.push({
      text: `${" ".repeat(Math.max(0, width - rightLen))}${safeRight}`,
      tone,
    });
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
  const statusText =
    input.orderStatus === "VOID"
      ? isEn
        ? "*** VOID ***"
        : "*** DIBATALKAN ***"
      : input.isSettled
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
    const isWeight =
      item.pricingMode === "WEIGHT" &&
      typeof item.weightGrams === "number" &&
      item.weightGrams > 0 &&
      item.weightUnit != null;

    itemLines.push(
      ...twoColWrapped(
        isWeight ? item.name : `${item.qty}x ${item.name}`,
        formatIdr(item.lineTotalIdr),
        "normal",
      ),
    );
    if (
      isWeight &&
      item.weightUnit &&
      typeof item.weightGrams === "number" &&
      typeof item.unitPriceIdr === "number"
    ) {
      pushIndentedWrapped(
        itemLines,
        formatWeightRateLine(
          item.weightGrams,
          item.weightUnit,
          item.unitPriceIdr,
          lang,
        ),
        "  ",
        "muted",
      );
    }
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
